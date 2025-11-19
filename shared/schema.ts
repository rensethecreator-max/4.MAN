import { sql, isNotNull } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Engine Types
export const ENGINE_TYPES = ["telegraph", "wordpress", "static_site", "github_gist", "paste_platform"] as const;
export type EngineType = typeof ENGINE_TYPES[number];

// Campaign Status
export const CAMPAIGN_STATUSES = ["pending", "running", "completed", "failed", "paused"] as const;
export type CampaignStatus = typeof CAMPAIGN_STATUSES[number];

// Publish Job Status
export const JOB_STATUSES = ["queued", "processing", "success", "failed"] as const;
export type JobStatus = typeof JOB_STATUSES[number];

// Indexing Submission Status
export const INDEXING_STATUSES = ["pending", "success", "failed"] as const;
export type IndexingStatus = typeof INDEXING_STATUSES[number];

// Engines Table
export const engines = pgTable("engines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(),
  name: text("name").notNull(),
  baseUrl: text("base_url"),
  authJson: jsonb("auth_json"),
  rateLimitPerHour: integer("rate_limit_per_hour").notNull().default(100),
  maxDailyPosts: integer("max_daily_posts").notNull().default(1000),
  isActive: boolean("is_active").notNull().default(true),
  postsToday: integer("posts_today").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  lastErrorAt: timestamp("last_error_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const enginesRelations = relations(engines, ({ many }) => ({
  domains: many(domains),
  publishJobs: many(publishJobs),
}));

// Domains Table
export const domains = pgTable("domains", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domain: text("domain").notNull().unique(),
  engineId: varchar("engine_id").references(() => engines.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const domainsRelations = relations(domains, ({ one }) => ({
  engine: one(engines, {
    fields: [domains.engineId],
    references: [engines.id],
  }),
}));

// Campaigns Table
export const campaigns = pgTable("campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  externalId: text("external_id"),
  name: text("name").notNull(),
  targetUrl: text("target_url"),
  status: text("status").notNull().default("pending"),
  totalItems: integer("total_items").notNull().default(0),
  completedItems: integer("completed_items").notNull().default(0),
  failedItems: integer("failed_items").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
});

export const campaignsRelations = relations(campaigns, ({ many }) => ({
  contentItems: many(contentItems),
}));

// Content Items Table
export const contentItems = pgTable("content_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  slug: text("slug"),
  htmlBody: text("html_body").notNull(),
  tags: text("tags").array(),
  metaJson: jsonb("meta_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const contentItemsRelations = relations(contentItems, ({ one, many }) => ({
  campaign: one(campaigns, {
    fields: [contentItems.campaignId],
    references: [campaigns.id],
  }),
  publishJobs: many(publishJobs),
}));

// Publish Jobs Table
export const publishJobs = pgTable("publish_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contentItemId: varchar("content_item_id").references(() => contentItems.id, { onDelete: "cascade" }).notNull(),
  engineId: varchar("engine_id").references(() => engines.id, { onDelete: "set null" }),
  domainId: varchar("domain_id").references(() => domains.id),
  status: text("status").notNull().default("queued"),
  publishedUrl: text("published_url"),
  errorMessage: text("error_message"),
  retryCount: integer("retry_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
});

// Indexing Submissions Table (must be before publishJobsRelations to avoid ReferenceError)
export const indexingSubmissions = pgTable("indexing_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publishJobId: varchar("publish_job_id").references(() => publishJobs.id, { onDelete: "cascade" }).notNull(),
  url: text("url").notNull(),
  service: text("service").notNull(),
  status: text("status").notNull().default("pending"),
  responseData: jsonb("response_data"),
  errorMessage: text("error_message"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
}, (table) => ({
  publishJobIdIdx: index("idx_indexing_submissions_publish_job_id").on(table.publishJobId),
  urlIdx: index("idx_indexing_submissions_url").on(table.url),
  submittedAtIdx: index("idx_indexing_submissions_submitted_at").on(table.submittedAt),
}));

export const publishJobsRelations = relations(publishJobs, ({ one, many }) => ({
  contentItem: one(contentItems, {
    fields: [publishJobs.contentItemId],
    references: [contentItems.id],
  }),
  engine: one(engines, {
    fields: [publishJobs.engineId],
    references: [engines.id],
  }),
  indexingSubmissions: many(indexingSubmissions),
}));

export const indexingSubmissionsRelations = relations(indexingSubmissions, ({ one }) => ({
  publishJob: one(publishJobs, {
    fields: [indexingSubmissions.publishJobId],
    references: [publishJobs.id],
  }),
}));

// Insert Schemas
export const insertEngineSchema = createInsertSchema(engines).omit({
  id: true,
  createdAt: true,
  postsToday: true,
  errorCount: true,
  lastErrorAt: true,
}).extend({
  type: z.enum(ENGINE_TYPES),
});

export const insertDomainSchema = createInsertSchema(domains).omit({
  id: true,
  createdAt: true,
});

export const insertCampaignSchema = createInsertSchema(campaigns).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  totalItems: true,
  completedItems: true,
  failedItems: true,
}).extend({
  status: z.enum(CAMPAIGN_STATUSES).optional(),
});

export const insertContentItemSchema = createInsertSchema(contentItems).omit({
  id: true,
  createdAt: true,
}).required({
  campaignId: true,
});

export const insertPublishJobSchema = createInsertSchema(publishJobs).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  retryCount: true,
}).required({
  contentItemId: true,
}).extend({
  status: z.enum(JOB_STATUSES).optional(),
});

export const insertIndexingSubmissionSchema = createInsertSchema(indexingSubmissions).omit({
  id: true,
  submittedAt: true,
}).required({
  publishJobId: true,
  url: true,
  service: true,
}).extend({
  status: z.enum(INDEXING_STATUSES).optional(),
});

// TypeScript Types
export type Engine = typeof engines.$inferSelect;
export type InsertEngine = z.infer<typeof insertEngineSchema>;

export type Domain = typeof domains.$inferSelect;
export type InsertDomain = z.infer<typeof insertDomainSchema>;

export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;

export type ContentItem = typeof contentItems.$inferSelect;
export type InsertContentItem = z.infer<typeof insertContentItemSchema>;

export type PublishJob = typeof publishJobs.$inferSelect;
export type InsertPublishJob = z.infer<typeof insertPublishJobSchema>;

export type IndexingSubmission = typeof indexingSubmissions.$inferSelect;
export type InsertIndexingSubmission = z.infer<typeof insertIndexingSubmissionSchema>;

// Stats Type for Dashboard
export type DashboardStats = {
  postsToday: number;
  activeEngines: number;
  errorRate: number;
  activeCampaigns: number;
  urlsIndexedToday: number;
  indexingSuccessRate: number;
};

// Published Content Type for Feeds
export type PublishedContent = {
  title: string;
  htmlBody: string;
  publishedUrl: string;
  completedAt: Date;
  campaignId: string;
  campaignName: string;
  targetUrl: string | null;
};
