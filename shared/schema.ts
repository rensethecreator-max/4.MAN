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

// RSS Ping Services
export const RSS_PING_SERVICES = ["pingomatic", "google", "bing", "feedburner"] as const;
export type RssPingService = typeof RSS_PING_SERVICES[number];

// RSS Ping Status
export const RSS_PING_STATUSES = ["success", "failed"] as const;
export type RssPingStatus = typeof RSS_PING_STATUSES[number];

// Safety Check Types
export const SAFETY_CHECK_TYPES = ["duplicate_content", "excessive_links", "keyword_stuffing", "short_content", "long_content", "all_caps_title", "bulk_campaign"] as const;
export type SafetyCheckType = typeof SAFETY_CHECK_TYPES[number];

// Safety Check Severity
export const SAFETY_SEVERITIES = ["low", "medium", "high"] as const;
export type SafetySeverity = typeof SAFETY_SEVERITIES[number];

// Pattern Time Windows
export const PATTERN_TIME_WINDOWS = ["hourly", "daily", "weekly"] as const;
export type PatternTimeWindow = typeof PATTERN_TIME_WINDOWS[number];

// Pattern Types
export const PATTERN_TYPES = ["burst", "steady", "random", "suspicious"] as const;
export type PatternType = typeof PATTERN_TYPES[number];

// Indexing Strategy Types
export const INDEXING_STRATEGIES = ["immediate", "staggered", "batched"] as const;
export type IndexingStrategy = typeof INDEXING_STRATEGIES[number];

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
  riskScore: integer("risk_score").notNull().default(0),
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
  riskScore: integer("risk_score").notNull().default(0),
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
  safetyChecks: many(safetyChecks),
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
  safetyChecks: many(safetyChecks),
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
  rssPings: many(rssPings),
}));

export const indexingSubmissionsRelations = relations(indexingSubmissions, ({ one }) => ({
  publishJob: one(publishJobs, {
    fields: [indexingSubmissions.publishJobId],
    references: [publishJobs.id],
  }),
}));

// RSS Pings Table (must be before publishJobsRelations to avoid ReferenceError)
export const rssPings = pgTable("rss_pings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  publishJobId: varchar("publish_job_id").references(() => publishJobs.id, { onDelete: "cascade" }).notNull(),
  service: text("service").notNull(),
  feedUrl: text("feed_url").notNull(),
  status: text("status").notNull().default("failed"),
  responseData: jsonb("response_data"),
  errorMessage: text("error_message"),
  pingedAt: timestamp("pinged_at").defaultNow().notNull(),
}, (table) => ({
  publishJobIdIdx: index("idx_rss_pings_publish_job_id").on(table.publishJobId),
  serviceIdx: index("idx_rss_pings_service").on(table.service),
  pingedAtIdx: index("idx_rss_pings_pinged_at").on(table.pingedAt),
}));

export const rssPingsRelations = relations(rssPings, ({ one }) => ({
  publishJob: one(publishJobs, {
    fields: [rssPings.publishJobId],
    references: [publishJobs.id],
  }),
}));

// Safety Checks Table
export const safetyChecks = pgTable("safety_checks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contentItemId: varchar("content_item_id").references(() => contentItems.id, { onDelete: "cascade" }),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }),
  checkType: text("check_type").notNull(),
  severity: text("severity").notNull(),
  passed: boolean("passed").notNull(),
  details: text("details"),
  checkedAt: timestamp("checked_at").defaultNow().notNull(),
}, (table) => ({
  contentItemIdIdx: index("idx_safety_checks_content_item_id").on(table.contentItemId),
  campaignIdIdx: index("idx_safety_checks_campaign_id").on(table.campaignId),
  checkedAtIdx: index("idx_safety_checks_checked_at").on(table.checkedAt),
}));

export const safetyChecksRelations = relations(safetyChecks, ({ one }) => ({
  contentItem: one(contentItems, {
    fields: [safetyChecks.contentItemId],
    references: [contentItems.id],
  }),
  campaign: one(campaigns, {
    fields: [safetyChecks.campaignId],
    references: [campaigns.id],
  }),
}));

// Publishing Patterns Table
export const publishingPatterns = pgTable("publishing_patterns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  engineId: varchar("engine_id").references(() => engines.id, { onDelete: "cascade" }),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }),
  timeWindow: text("time_window").notNull(),
  patternType: text("pattern_type").notNull(),
  jobCount: integer("job_count").notNull().default(0),
  avgInterval: integer("avg_interval"),
  anomalyScore: integer("anomaly_score").notNull().default(0),
  detectedAt: timestamp("detected_at").defaultNow().notNull(),
  metadata: jsonb("metadata"),
}, (table) => ({
  engineIdIdx: index("idx_publishing_patterns_engine_id").on(table.engineId),
  campaignIdIdx: index("idx_publishing_patterns_campaign_id").on(table.campaignId),
  detectedAtIdx: index("idx_publishing_patterns_detected_at").on(table.detectedAt),
  anomalyScoreIdx: index("idx_publishing_patterns_anomaly_score").on(table.anomalyScore),
}));

// Indexing Configuration Table
export const indexingConfig = pgTable("indexing_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  strategy: text("strategy").notNull().default("staggered"),
  batchSize: integer("batch_size").notNull().default(100),
  minDelay: integer("min_delay").notNull().default(5000),
  maxDelay: integer("max_delay").notNull().default(30000),
  randomizeDelay: boolean("randomize_delay").notNull().default(true),
  maxRetries: integer("max_retries").notNull().default(3),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Pending Index URLs Table (Queue)
export const pendingIndexUrls = pgTable("pending_index_urls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  url: text("url").notNull(),
  publishJobId: varchar("publish_job_id").references(() => publishJobs.id, { onDelete: "cascade" }),
  priority: integer("priority").notNull().default(0),
  retryCount: integer("retry_count").notNull().default(0),
  lastError: text("last_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  urlIdx: index("idx_pending_index_urls_url").on(table.url),
  createdAtIdx: index("idx_pending_index_urls_created_at").on(table.createdAt),
  priorityIdx: index("idx_pending_index_urls_priority").on(table.priority),
}));

export const publishingPatternsRelations = relations(publishingPatterns, ({ one }) => ({
  engine: one(engines, {
    fields: [publishingPatterns.engineId],
    references: [engines.id],
  }),
  campaign: one(campaigns, {
    fields: [publishingPatterns.campaignId],
    references: [campaigns.id],
  }),
}));

// Insert Schemas
export const insertEngineSchema = createInsertSchema(engines).omit({
  id: true,
  createdAt: true,
  postsToday: true,
  errorCount: true,
  lastErrorAt: true,
  riskScore: true,
}).extend({
  type: z.enum(ENGINE_TYPES),
});

export const insertDomainSchema = createInsertSchema(domains).omit({
  id: true,
  createdAt: true,
  riskScore: true,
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

export const insertSafetyCheckSchema = createInsertSchema(safetyChecks).omit({
  id: true,
  checkedAt: true,
}).extend({
  checkType: z.enum(SAFETY_CHECK_TYPES),
  severity: z.enum(SAFETY_SEVERITIES),
});

export const insertPublishingPatternSchema = createInsertSchema(publishingPatterns).omit({
  id: true,
  detectedAt: true,
}).extend({
  timeWindow: z.enum(PATTERN_TIME_WINDOWS),
  patternType: z.enum(PATTERN_TYPES),
});

export const insertRssPingSchema = createInsertSchema(rssPings).omit({
  id: true,
  pingedAt: true,
}).required({
  publishJobId: true,
  service: true,
  feedUrl: true,
}).extend({
  service: z.enum(RSS_PING_SERVICES),
  status: z.enum(RSS_PING_STATUSES).optional(),
});

export const insertIndexingConfigSchema = createInsertSchema(indexingConfig).omit({
  id: true,
  updatedAt: true,
}).extend({
  strategy: z.enum(INDEXING_STRATEGIES),
});

export const insertPendingIndexUrlSchema = createInsertSchema(pendingIndexUrls).omit({
  id: true,
  createdAt: true,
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

export type SafetyCheck = typeof safetyChecks.$inferSelect;
export type InsertSafetyCheck = z.infer<typeof insertSafetyCheckSchema>;

export type PublishingPattern = typeof publishingPatterns.$inferSelect;
export type InsertPublishingPattern = z.infer<typeof insertPublishingPatternSchema>;

export type RssPing = typeof rssPings.$inferSelect;
export type InsertRssPing = z.infer<typeof insertRssPingSchema>;

export type IndexingConfig = typeof indexingConfig.$inferSelect;
export type InsertIndexingConfig = z.infer<typeof insertIndexingConfigSchema>;

export type PendingIndexUrl = typeof pendingIndexUrls.$inferSelect;
export type InsertPendingIndexUrl = z.infer<typeof insertPendingIndexUrlSchema>;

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

// Fleet Health Metrics Type
export type FleetHealthMetrics = {
  totalEngines: {
    active: number;
    paused: number;
    disabled: number;
  };
  todayStats: {
    totalPublishes: number;
    successful: number;
    failed: number;
    successRate: number;
  };
  engineHealth: {
    approachingLimits: Array<{
      engineId: string;
      name: string;
      usage: number;
      limit: number;
      usagePercent: number;
    }>;
    recentFailures: Array<{
      engineId: string;
      name: string;
      failureCount: number;
    }>;
  };
  performanceByPlatform: Record<string, {
    total: number;
    success: number;
    rate: number;
  }>;
  topPerformers: Array<{
    id: string;
    name: string;
    platform: string;
    successRate: number;
    totalJobs: number;
  }>;
  problemEngines: Array<{
    id: string;
    name: string;
    platform: string;
    successRate: number;
    recentFailures: number;
  }>;
};
