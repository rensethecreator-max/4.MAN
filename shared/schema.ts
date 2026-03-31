import { sql, isNotNull } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, json, serial, index } from "drizzle-orm/pg-core";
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
export const SAFETY_CHECK_TYPES = ["duplicate_content", "excessive_links", "keyword_stuffing", "short_content", "long_content", "all_caps_title", "bulk_campaign", "all_checks"] as const;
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

// Support Conversation Status
export const SUPPORT_CONVERSATION_STATUSES = ["active", "resolved", "escalated"] as const;
export type SupportConversationStatus = typeof SUPPORT_CONVERSATION_STATUSES[number];

// Support Conversation Priority
export const SUPPORT_PRIORITIES = ["low", "normal", "high", "critical"] as const;
export type SupportPriority = typeof SUPPORT_PRIORITIES[number];

// Support Message Roles
export const SUPPORT_MESSAGE_ROLES = ["user", "assistant", "system"] as const;
export type SupportMessageRole = typeof SUPPORT_MESSAGE_ROLES[number];

// Diagnostic Issue Types
export const DIAGNOSTIC_ISSUE_TYPES = ["RATE_LIMIT", "CAPTCHA_LOOP", "PROXY_TIMEOUT", "PLATFORM_BLOCK", "HIGH_FAILURE_RATE", "ENGINE_FAILURE", "STUCK_CAMPAIGN"] as const;
export type DiagnosticIssueType = typeof DIAGNOSTIC_ISSUE_TYPES[number];

// Diagnostic Issue Status
export const DIAGNOSTIC_ISSUE_STATUSES = ["detected", "analyzing", "repairing", "resolved", "failed"] as const;
export type DiagnosticIssueStatus = typeof DIAGNOSTIC_ISSUE_STATUSES[number];

// Diagnostic Severities
export const DIAGNOSTIC_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type DiagnosticSeverity = typeof DIAGNOSTIC_SEVERITIES[number];

// Repair Action Types
export const REPAIR_ACTION_TYPES = ["RETRY_BACKOFF", "ROTATE_PROXY", "SWITCH_ENGINE", "REDUCE_RATE"] as const;
export type RepairActionType = typeof REPAIR_ACTION_TYPES[number];

// Repair Action Status
export const REPAIR_ACTION_STATUSES = ["pending", "executing", "success", "failed"] as const;
export type RepairActionStatus = typeof REPAIR_ACTION_STATUSES[number];

// Copilot Analysis Types
export const COPILOT_ANALYSIS_TYPES = ["campaign_health", "recommendations", "optimization"] as const;
export type CopilotAnalysisType = typeof COPILOT_ANALYSIS_TYPES[number];

// Onboarding Steps
export const ONBOARDING_STEPS = ["welcome", "first_engine", "first_campaign", "first_publish"] as const;
export type OnboardingStep = typeof ONBOARDING_STEPS[number];

// Onboarding Status
export const ONBOARDING_STATUSES = ["incomplete", "skipped", "completed"] as const;
export type OnboardingStatus = typeof ONBOARDING_STATUSES[number];

// System Alert Types
export const SYSTEM_ALERT_TYPES = ["HIGH_FAILURE_RATE", "RATE_LIMIT_REACHED", "ENGINE_DOWN", "BUDGET_WARNING", "RATE_LIMIT", "PROXY_TIMEOUT", "ENGINE_FAILURE", "PLATFORM_BLOCK", "STUCK_CAMPAIGN", "CAPTCHA_LOOP"] as const;
export type SystemAlertType = typeof SYSTEM_ALERT_TYPES[number];

// System Alert Severity
export const SYSTEM_ALERT_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type SystemAlertSeverity = typeof SYSTEM_ALERT_SEVERITIES[number];

// System Alert Entity Types
export const SYSTEM_ALERT_ENTITY_TYPES = ["engine", "campaign", "domain", "job"] as const;
export type SystemAlertEntityType = typeof SYSTEM_ALERT_ENTITY_TYPES[number];

// System Alert Sources
export const SYSTEM_ALERT_SOURCES = ["diagnostics", "copilot", "manual"] as const;
export type SystemAlertSource = typeof SYSTEM_ALERT_SOURCES[number];

// API Key Scopes
export const API_KEY_SCOPES = ["full", "read-only"] as const;
export type ApiKeyScope = typeof API_KEY_SCOPES[number];

// Webhook Event Types
export const WEBHOOK_EVENT_TYPES = ["job.completed", "job.failed", "campaign.completed", "campaign.failed"] as const;
export type WebhookEventType = typeof WEBHOOK_EVENT_TYPES[number];

// Webhook Delivery Status
export const WEBHOOK_DELIVERY_STATUSES = ["pending", "success", "failed"] as const;
export type WebhookDeliveryStatus = typeof WEBHOOK_DELIVERY_STATUSES[number];

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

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
  diagnosticIssues: many(diagnosticIssues),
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
  distributionTemplateId: varchar("distribution_template_id").references(() => distributionTemplates.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
});

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  distributionTemplate: one(distributionTemplates, {
    fields: [campaigns.distributionTemplateId],
    references: [distributionTemplates.id],
  }),
  contentItems: many(contentItems),
  safetyChecks: many(safetyChecks),
  diagnosticIssues: many(diagnosticIssues),
  copilotAnalyses: many(copilotAnalyses),
}));

// Content Items Table
export const contentItems = pgTable("content_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  campaignId: varchar("campaign_id").references(() => campaigns.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  slug: text("slug"),
  htmlBody: text("html_body").notNull(),
  language: varchar("language", { length: 10 }).notNull().default("en"),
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

// Support Conversations Table
export const supportConversations = pgTable("support_conversations", {
  id: serial("id").primaryKey(),
  sessionId: varchar("session_id", { length: 255 }).notNull().unique(),
  userId: integer("user_id"),
  status: varchar("status", { length: 20 }).default("active"),
  subject: text("subject"),
  priority: varchar("priority", { length: 20 }).default("normal"),
  escalated: boolean("escalated").default(false),
  escalatedAt: timestamp("escalated_at"),
  resolvedAt: timestamp("resolved_at"),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Support Messages Table
export const supportMessages = pgTable("support_messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").references(() => supportConversations.id).notNull(),
  role: varchar("role", { length: 20 }).notNull(),
  content: text("content").notNull(),
  toolCalls: json("tool_calls"),
  toolResults: json("tool_results"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Diagnostic Issues Table
export const diagnosticIssues = pgTable("diagnostic_issues", {
  id: serial("id").primaryKey(),
  issueType: varchar("issue_type", { length: 50 }).notNull(),
  severity: varchar("severity", { length: 20 }).default("medium"),
  status: varchar("status", { length: 20 }).default("detected"),
  engineId: varchar("engine_id").references(() => engines.id),
  campaignId: varchar("campaign_id").references(() => campaigns.id),
  jobId: varchar("job_id", { length: 255 }),
  description: text("description"),
  logSnippet: text("log_snippet"),
  autoRepairAttempted: boolean("auto_repair_attempted").default(false),
  resolvedAt: timestamp("resolved_at"),
  detectedAt: timestamp("detected_at").defaultNow(),
});

// Repair Actions Table
export const repairActions = pgTable("repair_actions", {
  id: serial("id").primaryKey(),
  issueId: integer("issue_id").references(() => diagnosticIssues.id).notNull(),
  actionType: varchar("action_type", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending"),
  details: json("details"),
  result: text("result"),
  errorMessage: text("error_message"),
  executedAt: timestamp("executed_at").defaultNow(),
});

// Copilot Analyses Table
export const copilotAnalyses = pgTable("copilot_analyses", {
  id: serial("id").primaryKey(),
  campaignId: varchar("campaign_id").references(() => campaigns.id).notNull(),
  analysisType: varchar("analysis_type", { length: 50 }).default("campaign_health"),
  insights: json("insights").notNull(),
  recommendations: json("recommendations").notNull(),
  metrics: json("metrics"),
  score: integer("score"),
  priority: varchar("priority", { length: 20 }).default("normal"),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
});

// Onboarding Progress Table
export const onboardingProgress = pgTable("onboarding_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  step: varchar("step", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).default("incomplete"),
  metadata: json("metadata"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// System Alerts Table
export const systemAlerts = pgTable("system_alerts", {
  id: serial("id").primaryKey(),
  alertType: varchar("alert_type", { length: 50 }).notNull(),
  severity: varchar("severity", { length: 20 }).default("medium"),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  source: varchar("source", { length: 100 }),
  entityType: varchar("entity_type", { length: 50 }),
  entityId: integer("entity_id"),
  actionRequired: boolean("action_required").default(false),
  acknowledged: boolean("acknowledged").default(false),
  acknowledgedAt: timestamp("acknowledged_at"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// API Keys Table
export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  keyHash: varchar("key_hash").notNull().unique(),
  keyPrefix: varchar("key_prefix").notNull(),
  scope: varchar("scope").notNull().default("full"),
  isActive: boolean("is_active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at"),
  usageCount: integer("usage_count").notNull().default(0),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  revokedAt: timestamp("revoked_at"),
  revokedBy: varchar("revoked_by").references(() => users.id),
  expiresAt: timestamp("expires_at"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Distribution Template Types
export const DISTRIBUTION_TEMPLATE_TYPES = ["all_telegraph", "aggressive", "balanced", "stealth", "wordpress_heavy", "custom"] as const;
export type DistributionTemplateType = typeof DISTRIBUTION_TEMPLATE_TYPES[number];

// Distribution Templates Table
export const distributionTemplates = pgTable("distribution_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  templateType: text("template_type").notNull().default("custom"),
  isBuiltIn: boolean("is_built_in").notNull().default(false),
  allocations: jsonb("allocations").notNull(),
  maxConcurrency: integer("max_concurrency").notNull().default(5),
  maxDailyTarget: integer("max_daily_target").notNull().default(10000),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Webhook Configurations Table
export const webhookConfigs = pgTable("webhook_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  url: text("url").notNull(),
  events: text("events").array().notNull(),
  secret: varchar("secret").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  maxRetries: integer("max_retries").notNull().default(3),
  retryDelaySeconds: integer("retry_delay_seconds").notNull().default(60),
  timeoutSeconds: integer("timeout_seconds").notNull().default(30),
  headers: jsonb("headers"),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Webhook Deliveries Table
export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  webhookConfigId: varchar("webhook_config_id").notNull().references(() => webhookConfigs.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  jobId: varchar("job_id").references(() => publishJobs.id),
  campaignId: varchar("campaign_id").references(() => campaigns.id),
  status: text("status").notNull().default("pending"),
  attempt: integer("attempt").notNull().default(1),
  requestPayload: jsonb("request_payload").notNull(),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  errorMessage: text("error_message"),
  deliveredAt: timestamp("delivered_at"),
  nextRetryAt: timestamp("next_retry_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const webhookConfigsRelations = relations(webhookConfigs, ({ many }) => ({
  deliveries: many(webhookDeliveries),
}));

export const webhookDeliveriesRelations = relations(webhookDeliveries, ({ one }) => ({
  config: one(webhookConfigs, {
    fields: [webhookDeliveries.webhookConfigId],
    references: [webhookConfigs.id],
  }),
  job: one(publishJobs, {
    fields: [webhookDeliveries.jobId],
    references: [publishJobs.id],
  }),
  campaign: one(campaigns, {
    fields: [webhookDeliveries.campaignId],
    references: [campaigns.id],
  }),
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

export const supportConversationsRelations = relations(supportConversations, ({ many }) => ({
  messages: many(supportMessages),
}));

export const supportMessagesRelations = relations(supportMessages, ({ one }) => ({
  conversation: one(supportConversations, {
    fields: [supportMessages.conversationId],
    references: [supportConversations.id],
  }),
}));

export const diagnosticIssuesRelations = relations(diagnosticIssues, ({ one, many }) => ({
  engine: one(engines, {
    fields: [diagnosticIssues.engineId],
    references: [engines.id],
  }),
  campaign: one(campaigns, {
    fields: [diagnosticIssues.campaignId],
    references: [campaigns.id],
  }),
  repairActions: many(repairActions),
}));

export const repairActionsRelations = relations(repairActions, ({ one }) => ({
  issue: one(diagnosticIssues, {
    fields: [repairActions.issueId],
    references: [diagnosticIssues.id],
  }),
}));

export const copilotAnalysesRelations = relations(copilotAnalyses, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [copilotAnalyses.campaignId],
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

export const insertSupportConversationSchema = createInsertSchema(supportConversations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  status: z.enum(SUPPORT_CONVERSATION_STATUSES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
});

export const insertSupportMessageSchema = createInsertSchema(supportMessages).omit({
  id: true,
  createdAt: true,
}).required({
  conversationId: true,
  role: true,
  content: true,
}).extend({
  role: z.enum(SUPPORT_MESSAGE_ROLES),
});

export const insertDiagnosticIssueSchema = createInsertSchema(diagnosticIssues).omit({
  id: true,
  detectedAt: true,
}).extend({
  issueType: z.enum(DIAGNOSTIC_ISSUE_TYPES),
  severity: z.enum(DIAGNOSTIC_SEVERITIES).optional(),
  status: z.enum(DIAGNOSTIC_ISSUE_STATUSES).optional(),
});

export const insertRepairActionSchema = createInsertSchema(repairActions).omit({
  id: true,
  executedAt: true,
}).required({
  issueId: true,
  actionType: true,
}).extend({
  actionType: z.enum(REPAIR_ACTION_TYPES),
  status: z.enum(REPAIR_ACTION_STATUSES).optional(),
});

export const insertCopilotAnalysisSchema = createInsertSchema(copilotAnalyses).omit({
  id: true,
  createdAt: true,
}).required({
  campaignId: true,
  insights: true,
  recommendations: true,
}).extend({
  analysisType: z.enum(COPILOT_ANALYSIS_TYPES).optional(),
  priority: z.enum(SUPPORT_PRIORITIES).optional(),
});

export const insertDistributionTemplateSchema = createInsertSchema(distributionTemplates).omit({
  id: true,
  createdAt: true,
}).extend({
  templateType: z.enum(DISTRIBUTION_TEMPLATE_TYPES),
});

export const insertOnboardingProgressSchema = createInsertSchema(onboardingProgress).omit({
  id: true,
  createdAt: true,
}).required({
  step: true,
}).extend({
  step: z.enum(ONBOARDING_STEPS),
  status: z.enum(ONBOARDING_STATUSES).optional(),
});

export const insertSystemAlertSchema = createInsertSchema(systemAlerts).omit({
  id: true,
  createdAt: true,
}).required({
  alertType: true,
  title: true,
  message: true,
}).extend({
  alertType: z.enum(SYSTEM_ALERT_TYPES),
  severity: z.enum(SYSTEM_ALERT_SEVERITIES).optional(),
  source: z.enum(SYSTEM_ALERT_SOURCES).optional(),
  entityType: z.enum(SYSTEM_ALERT_ENTITY_TYPES).optional(),
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().trim().min(1, "Name is required and cannot be empty"),
  scope: z.enum(API_KEY_SCOPES).default("full"),
});

export const insertWebhookConfigSchema = createInsertSchema(webhookConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  name: z.string().trim().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  events: z.array(z.enum(WEBHOOK_EVENT_TYPES)).min(1, "At least one event type required"),
  secret: z.string().trim().min(16, "Secret must be at least 16 characters"),
  maxRetries: z.number().int().min(0).max(10).default(3),
  retryDelaySeconds: z.number().int().min(1).max(3600).default(60),
  timeoutSeconds: z.number().int().min(1).max(300).default(30),
});

export const insertWebhookDeliverySchema = createInsertSchema(webhookDeliveries).omit({
  id: true,
  createdAt: true,
}).extend({
  eventType: z.enum(WEBHOOK_EVENT_TYPES),
  status: z.enum(WEBHOOK_DELIVERY_STATUSES).default("pending"),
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

export type SupportConversation = typeof supportConversations.$inferSelect;
export type InsertSupportConversation = z.infer<typeof insertSupportConversationSchema>;

export type SupportMessage = typeof supportMessages.$inferSelect;
export type InsertSupportMessage = z.infer<typeof insertSupportMessageSchema>;

export type DiagnosticIssue = typeof diagnosticIssues.$inferSelect;
export type InsertDiagnosticIssue = z.infer<typeof insertDiagnosticIssueSchema>;

export type RepairAction = typeof repairActions.$inferSelect;
export type InsertRepairAction = z.infer<typeof insertRepairActionSchema>;

export type CopilotAnalysis = typeof copilotAnalyses.$inferSelect;
export type InsertCopilotAnalysis = z.infer<typeof insertCopilotAnalysisSchema>;

export type OnboardingProgress = typeof onboardingProgress.$inferSelect;
export type InsertOnboardingProgress = z.infer<typeof insertOnboardingProgressSchema>;

export type SystemAlert = typeof systemAlerts.$inferSelect;
export type InsertSystemAlert = z.infer<typeof insertSystemAlertSchema>;

export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;

export type WebhookConfig = typeof webhookConfigs.$inferSelect;
export type InsertWebhookConfig = z.infer<typeof insertWebhookConfigSchema>;

export type WebhookDelivery = typeof webhookDeliveries.$inferSelect;
export type InsertWebhookDelivery = z.infer<typeof insertWebhookDeliverySchema>;

export type DistributionTemplate = typeof distributionTemplates.$inferSelect;
export type InsertDistributionTemplate = z.infer<typeof insertDistributionTemplateSchema>;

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
