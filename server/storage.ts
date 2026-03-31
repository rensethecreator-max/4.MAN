import { 
  users,
  engines, 
  domains, 
  campaigns, 
  contentItems, 
  publishJobs,
  indexingSubmissions,
  safetyChecks,
  publishingPatterns,
  rssPings,
  indexingConfig,
  pendingIndexUrls,
  supportConversations,
  supportMessages,
  diagnosticIssues,
  repairActions,
  systemAlerts,
  copilotAnalyses,
  apiKeys,
  webhookConfigs,
  webhookDeliveries,
  distributionTemplates,
  type User,
  type UpsertUser,
  type Engine, 
  type InsertEngine,
  type Domain,
  type InsertDomain,
  type Campaign,
  type InsertCampaign,
  type ContentItem,
  type InsertContentItem,
  type PublishJob,
  type InsertPublishJob,
  type IndexingSubmission,
  type InsertIndexingSubmission,
  type SafetyCheck,
  type InsertSafetyCheck,
  type PublishingPattern,
  type InsertPublishingPattern,
  type RssPing,
  type InsertRssPing,
  type IndexingConfig,
  type InsertIndexingConfig,
  type PendingIndexUrl,
  type InsertPendingIndexUrl,
  type SupportConversation,
  type InsertSupportConversation,
  type SupportMessage,
  type InsertSupportMessage,
  type DiagnosticIssue,
  type InsertDiagnosticIssue,
  type RepairAction,
  type InsertRepairAction,
  type SystemAlert,
  type InsertSystemAlert,
  type CopilotAnalysis,
  type InsertCopilotAnalysis,
  type ApiKey,
  type InsertApiKey,
  type WebhookConfig,
  type InsertWebhookConfig,
  type WebhookDelivery,
  type InsertWebhookDelivery,
  type DistributionTemplate,
  type InsertDistributionTemplate,
  type DashboardStats,
  type PublishedContent,
  type FleetHealthMetrics,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, asc, and, sql, isNotNull, like, inArray } from "drizzle-orm";
import { enqueueJob, enqueueMultipleJobs } from "./queue/publish-queue";
import { isQueueEnabled } from "./queue/config";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Engines
  getAllEngines(): Promise<Engine[]>;
  getEngine(id: string): Promise<Engine | undefined>;
  createEngine(engine: InsertEngine): Promise<Engine>;
  createEngines(engines: InsertEngine[]): Promise<Engine[]>;
  updateEngine(id: string, updates: Partial<InsertEngine>): Promise<Engine | undefined>;
  updateEngines(ids: string[], updates: Partial<InsertEngine>): Promise<number>;
  deleteEngines(ids: string[]): Promise<number>;
  incrementEnginePosts(id: string): Promise<void>;
  incrementEngineErrors(id: string): Promise<void>;
  resetDailyPostCounts(): Promise<void>;

  // Domains
  getAllDomains(): Promise<Domain[]>;
  getDomain(id: string): Promise<Domain | undefined>;
  createDomain(domain: InsertDomain): Promise<Domain>;
  updateDomain(id: string, updates: Partial<InsertDomain>): Promise<Domain | undefined>;
  updateDomains(ids: string[], updates: Partial<InsertDomain>): Promise<number>;
  deleteDomains(ids: string[]): Promise<number>;

  // Campaigns
  getAllCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign | undefined>;
  createCampaignWithContent(data: {
    campaign: InsertCampaign;
    content: Array<{ title: string; content: string; slug?: string; language?: string }>;
    autoPublish?: boolean;
    enginesPerContent?: number;
    targetEngines?: string[];
  }): Promise<{
    campaign: Campaign;
    contentItems: ContentItem[];
    jobs?: PublishJob[];
  }>;
  addContentItemsWithJobs(data: {
    campaignId: string;
    content: Array<{ title: string; content: string; slug?: string; language?: string }>;
    autoPublish?: boolean;
    enginesPerContent?: number;
    targetEngines?: string[];
  }): Promise<{
    contentItems: ContentItem[];
    jobs?: PublishJob[];
  }>;
  getCampaignWithStats(campaignId: string): Promise<{
    campaign: Campaign;
    stats: {
      totalContent: number;
      totalJobs: number;
      successJobs: number;
      failedJobs: number;
      pendingJobs: number;
      processingJobs: number;
    };
    recentJobs: Array<PublishJob & { 
      content?: ContentItem;
      engine?: Engine;
    }>;
  }>;

  // Content Items
  getAllContentItems(): Promise<ContentItem[]>;
  getContentItem(id: string): Promise<ContentItem | undefined>;
  getContentItemsByCampaign(campaignId: string): Promise<ContentItem[]>;
  createContentItem(item: InsertContentItem): Promise<ContentItem>;

  // Publish Jobs
  getAllPublishJobs(): Promise<PublishJob[]>;
  getRecentPublishJobs(limit: number): Promise<PublishJob[]>;
  getPublishJob(id: string): Promise<PublishJob | undefined>;
  getPublishJobByUrl(url: string): Promise<PublishJob | undefined>;
  getQueuedJobs(limit: number): Promise<PublishJob[]>;
  getJobsForCampaign(campaignId: string): Promise<PublishJob[]>;
  createPublishJob(job: InsertPublishJob): Promise<PublishJob>;
  updatePublishJob(id: string, updates: Partial<PublishJob>): Promise<PublishJob | undefined>;
  getJobWithRelations(jobId: string): Promise<{
    job: PublishJob;
    content: ContentItem;
    engine: Engine | undefined;
  } | null>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;
  getFleetHealthMetrics(): Promise<FleetHealthMetrics>;

  // Health & Automation
  checkEngineHealth(engineId: string): Promise<void>;
  updateCampaignStatus(campaignId: string): Promise<void>;

  // Feeds
  getPublishedContentByCampaign(campaignId: string): Promise<PublishedContent[]>;
  getPublishedContentByDomain(domainId: string): Promise<PublishedContent[]>;
  getAllPublishedContent(): Promise<PublishedContent[]>;

  // Re-indexing
  getSuccessfulPublishJobsForContent(contentItemId: string): Promise<PublishJob[]>;
  getSuccessfulPublishJobsForCampaign(campaignId: string): Promise<PublishJob[]>;

  // Risk Scoring
  calculateEngineRiskScore(engineId: string): Promise<number>;
  calculateDomainRiskScore(domainId: string): Promise<number>;
  updateEngineRiskScore(engineId: string, score: number): Promise<void>;
  updateDomainRiskScore(domainId: string, score: number): Promise<void>;

  // Safety Checks
  createSafetyCheck(check: InsertSafetyCheck): Promise<SafetyCheck>;
  getSafetyChecksForContent(contentItemId: string): Promise<SafetyCheck[]>;
  getSafetyChecksForCampaign(campaignId: string): Promise<SafetyCheck[]>;
  getAllSafetyChecks(filters?: { severity?: string; checkType?: string; passed?: boolean; limit?: number }): Promise<SafetyCheck[]>;

  // Publishing Patterns
  createPublishingPattern(pattern: InsertPublishingPattern): Promise<PublishingPattern>;
  getPatternsByEngine(engineId: string): Promise<PublishingPattern[]>;
  getPatternsByCampaign(campaignId: string): Promise<PublishingPattern[]>;
  getAnomalousPatterns(threshold: number): Promise<PublishingPattern[]>;
  getAllPatterns(filters?: { timeWindow?: string; patternType?: string; limit?: number }): Promise<PublishingPattern[]>;
  getJobsForEngineInTimeWindow(engineId: string, startDate: Date, endDate: Date): Promise<PublishJob[]>;
  getJobsForCampaignInTimeWindow(campaignId: string, startDate: Date, endDate: Date): Promise<PublishJob[]>;

  // RSS Pings
  createRssPing(ping: InsertRssPing): Promise<RssPing>;
  getRssPingsForJob(publishJobId: string): Promise<RssPing[]>;
  getRecentRssPings(limit: number): Promise<RssPing[]>;
  getAllRssPings(filters?: { service?: string; status?: string; limit?: number }): Promise<RssPing[]>;

  // Indexing Configuration
  getIndexingConfig(): Promise<IndexingConfig>;
  updateIndexingConfig(config: Partial<InsertIndexingConfig>): Promise<IndexingConfig>;

  // Pending Index URLs (Queue)
  addPendingIndexUrl(data: InsertPendingIndexUrl): Promise<PendingIndexUrl>;
  getPendingIndexUrls(limit: number): Promise<PendingIndexUrl[]>;
  getPendingIndexUrlsCount(): Promise<number>;
  removePendingIndexUrl(id: string): Promise<void>;
  updatePendingIndexUrl(id: string, data: Partial<PendingIndexUrl>): Promise<void>;
  clearPendingIndexUrls(): Promise<number>;

  // Support Conversations
  createSupportConversation(data: InsertSupportConversation): Promise<SupportConversation>;
  createSupportMessage(data: InsertSupportMessage): Promise<SupportMessage>;
  getConversationMessages(conversationId: number): Promise<SupportMessage[]>;
  getSupportConversation(id: number): Promise<SupportConversation | undefined>;

  // Diagnostic Issues
  getDiagnosticIssues(filters?: { severity?: string; status?: string; engineId?: string; issueType?: string; limit?: number }): Promise<DiagnosticIssue[]>;
  getDiagnosticIssue(id: number): Promise<DiagnosticIssue | undefined>;
  createDiagnosticIssue(data: InsertDiagnosticIssue): Promise<DiagnosticIssue>;
  updateDiagnosticIssue(id: number, data: Partial<InsertDiagnosticIssue>): Promise<void>;
  
  // Repair Actions
  createRepairAction(data: InsertRepairAction): Promise<RepairAction>;
  getRepairActionsForIssue(issueId: number): Promise<RepairAction[]>;
  getRecentRepairActions(limit: number): Promise<RepairAction[]>;

  // System Alerts
  getSystemAlerts(filters?: { severity?: string; alertType?: string; acknowledged?: boolean; limit?: number }): Promise<SystemAlert[]>;
  createSystemAlert(data: InsertSystemAlert): Promise<SystemAlert>;

  // Copilot Analyses
  createCopilotAnalysis(data: InsertCopilotAnalysis): Promise<CopilotAnalysis>;
  getCopilotAnalysesForCampaign(campaignId: string): Promise<CopilotAnalysis[]>;
  getLatestCopilotAnalysis(campaignId: string): Promise<CopilotAnalysis | undefined>;

  // API Key operations
  createApiKey(data: InsertApiKey): Promise<ApiKey>;
  getApiKeys(): Promise<ApiKey[]>;
  getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined>;
  updateApiKeyUsage(id: string): Promise<void>;
  revokeApiKey(id: string, revokedBy: string): Promise<void>;

  // Webhook operations
  getActiveWebhooksByEvent(eventType: string): Promise<WebhookConfig[]>;
  createWebhookDelivery(data: InsertWebhookDelivery): Promise<WebhookDelivery>;
  updateWebhookDelivery(id: string, data: Partial<WebhookDelivery>): Promise<void>;

  // Webhook Config CRUD
  getAllWebhookConfigs(): Promise<WebhookConfig[]>;
  getWebhookConfigById(id: string): Promise<WebhookConfig | undefined>;
  createWebhookConfig(config: InsertWebhookConfig): Promise<WebhookConfig>;
  updateWebhookConfig(id: string, data: Partial<WebhookConfig>): Promise<WebhookConfig | undefined>;
  deleteWebhookConfig(id: string): Promise<void>;

  // Webhook Deliveries
  getWebhookDeliveries(webhookConfigId?: string, limit?: number): Promise<WebhookDelivery[]>;
  getWebhookDeliveryById(id: string): Promise<WebhookDelivery | undefined>;
  getRecentWebhookDeliveries(limit?: number): Promise<WebhookDelivery[]>;
  getPendingWebhookDeliveries(): Promise<WebhookDelivery[]>;
  getWebhookStats(webhookConfigId: string): Promise<{
    totalDeliveries: number;
    successCount: number;
    failureCount: number;
    successRate: number;
  }>;

  // Webhook CRUD (Convenience aliases for config methods)
  getAllWebhooks(): Promise<WebhookConfig[]>;
  getWebhookById(id: string): Promise<WebhookConfig | undefined>;
  createWebhook(data: InsertWebhookConfig): Promise<WebhookConfig>;
  updateWebhook(id: string, data: Partial<WebhookConfig>): Promise<WebhookConfig | undefined>;
  deleteWebhook(id: string): Promise<void>;

  // Distribution Templates
  getAllDistributionTemplates(): Promise<DistributionTemplate[]>;
  getDistributionTemplate(id: string): Promise<DistributionTemplate | undefined>;
  createDistributionTemplate(template: InsertDistributionTemplate): Promise<DistributionTemplate>;
  updateDistributionTemplate(id: string, updates: Partial<InsertDistributionTemplate>): Promise<DistributionTemplate | undefined>;
  deleteDistributionTemplate(id: string): Promise<void>;
  seedBuiltInTemplates(): Promise<void>;
}

/**
 * Interface for storage implementations that support search engine indexing.
 * Implementations of IStorage that don't support indexing can skip this interface.
 */
export interface IIndexingStorage {
  createIndexingSubmission(submission: InsertIndexingSubmission): Promise<IndexingSubmission>;
  updateIndexingSubmission(
    id: string,
    data: {
      status?: string;
      responseData?: any;
      errorMessage?: string;
    }
  ): Promise<void>;
  getIndexingSubmission(id: string): Promise<IndexingSubmission | undefined>;
  getAllIndexingSubmissions(filters?: { status?: string; service?: string; url?: string; limit?: number; offset?: number }): Promise<IndexingSubmission[]>;
  getIndexingSubmissionsByJob(publishJobId: string): Promise<IndexingSubmission[]>;
  getIndexingStats(): Promise<{ total: number; byStatus: Record<string, number>; todayCount: number }>;
}

export class DatabaseStorage implements IStorage, IIndexingStorage {
  // User operations (mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Engines
  async getAllEngines(): Promise<Engine[]> {
    return await db.select().from(engines).orderBy(desc(engines.createdAt));
  }

  async getEngine(id: string): Promise<Engine | undefined> {
    const [engine] = await db.select().from(engines).where(eq(engines.id, id));
    return engine || undefined;
  }

  async createEngine(engine: InsertEngine): Promise<Engine> {
    const [created] = await db.insert(engines).values(engine).returning();
    return created;
  }

  async createEngines(engineList: InsertEngine[]): Promise<Engine[]> {
    return await db.transaction(async (tx) => {
      const created = await tx.insert(engines).values(engineList).returning();
      return created;
    });
  }

  async updateEngine(id: string, updates: Partial<InsertEngine>): Promise<Engine | undefined> {
    const [updated] = await db
      .update(engines)
      .set(updates)
      .where(eq(engines.id, id))
      .returning();
    return updated || undefined;
  }

  async updateEngines(ids: string[], updates: Partial<InsertEngine>): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db
      .update(engines)
      .set(updates)
      .where(inArray(engines.id, ids))
      .returning();
    return result.length;
  }

  async deleteEngines(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db
      .delete(engines)
      .where(inArray(engines.id, ids))
      .returning();
    return result.length;
  }

  async incrementEnginePosts(id: string): Promise<void> {
    await db
      .update(engines)
      .set({ postsToday: sql`${engines.postsToday} + 1` })
      .where(eq(engines.id, id));
  }

  async incrementEngineErrors(id: string): Promise<void> {
    await db
      .update(engines)
      .set({ 
        errorCount: sql`${engines.errorCount} + 1`,
        lastErrorAt: new Date(),
      })
      .where(eq(engines.id, id));
  }

  async resetDailyPostCounts(): Promise<void> {
    await db.update(engines).set({ postsToday: 0 });
  }

  // Domains
  async getAllDomains(): Promise<Domain[]> {
    return await db.select().from(domains).orderBy(desc(domains.createdAt));
  }

  async getDomain(id: string): Promise<Domain | undefined> {
    const [domain] = await db.select().from(domains).where(eq(domains.id, id));
    return domain || undefined;
  }

  async createDomain(domain: InsertDomain): Promise<Domain> {
    const [created] = await db.insert(domains).values(domain).returning();
    return created;
  }

  async updateDomain(id: string, updates: Partial<InsertDomain>): Promise<Domain | undefined> {
    const [updated] = await db
      .update(domains)
      .set(updates)
      .where(eq(domains.id, id))
      .returning();
    return updated || undefined;
  }

  async updateDomains(ids: string[], updates: Partial<InsertDomain>): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db
      .update(domains)
      .set(updates)
      .where(inArray(domains.id, ids))
      .returning();
    return result.length;
  }

  async deleteDomains(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const result = await db
      .delete(domains)
      .where(inArray(domains.id, ids))
      .returning();
    return result.length;
  }

  // Campaigns
  async getAllCampaigns(): Promise<Campaign[]> {
    return await db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
  }

  async getCampaign(id: string): Promise<Campaign | undefined> {
    const [campaign] = await db.select().from(campaigns).where(eq(campaigns.id, id));
    return campaign || undefined;
  }

  async createCampaign(campaign: InsertCampaign): Promise<Campaign> {
    const [created] = await db.insert(campaigns).values(campaign).returning();
    return created;
  }

  async updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign | undefined> {
    const [updated] = await db
      .update(campaigns)
      .set(updates)
      .where(eq(campaigns.id, id))
      .returning();
    return updated || undefined;
  }

  async createCampaignWithContent(data: {
    campaign: InsertCampaign;
    content: Array<{ title: string; content: string; slug?: string; language?: string }>;
    autoPublish?: boolean;
    enginesPerContent?: number;
    targetEngines?: string[];
  }): Promise<{
    campaign: Campaign;
    contentItems: ContentItem[];
    jobs?: PublishJob[];
  }> {
    return await db.transaction(async (tx) => {
      // 1. Insert campaign with correct status and totalItems
      const [campaign] = await tx
        .insert(campaigns)
        .values({
          ...data.campaign,
          status: data.autoPublish ? "running" : "pending",
          totalItems: data.content.length,
        })
        .returning();

      // 2. Insert content items in bulk
      const contentValues = data.content.map((item) => ({
        campaignId: campaign.id,
        title: item.title,
        htmlBody: item.content,
        slug: item.slug,
        language: item.language || "en",
      }));
      
      const createdContentItems: ContentItem[] = await tx
        .insert(contentItems)
        .values(contentValues)
        .returning();

      // 3. If autoPublish, create jobs and enqueue them
      let jobs: PublishJob[] | undefined = undefined;

      if (data.autoPublish) {
        // Get available engines
        let availableEngines = await tx
          .select()
          .from(engines)
          .where(eq(engines.isActive, true));

        // Filter by targetEngines if provided
        if (data.targetEngines && data.targetEngines.length > 0) {
          availableEngines = availableEngines.filter((e) =>
            data.targetEngines!.includes(e.id)
          );
        }

        if (availableEngines.length > 0) {
          const enginesPerContent = data.enginesPerContent || 1;
          const jobValues: InsertPublishJob[] = [];

          // Check if campaign has a distribution template
          const templateId = data.campaign.distributionTemplateId;
          let templateAllocations: Record<string, number> | null = null;

          if (templateId) {
            const [template] = await tx
              .select()
              .from(distributionTemplates)
              .where(eq(distributionTemplates.id, templateId));
            if (template) {
              templateAllocations = template.allocations as Record<string, number>;
            }
          }

          if (templateAllocations) {
            // Template-based distribution
            const enginesByType: Record<string, typeof availableEngines> = {};
            availableEngines.forEach((e) => {
              if (!enginesByType[e.type]) enginesByType[e.type] = [];
              enginesByType[e.type].push(e);
            });

            const roundRobinCounters: Record<string, number> = {};

            createdContentItems.forEach((contentItem) => {
              for (let i = 0; i < enginesPerContent; i++) {
                const engine = this.pickEngineByTemplate(templateAllocations!, enginesByType, roundRobinCounters, availableEngines);
                jobValues.push({
                  contentItemId: contentItem.id,
                  engineId: engine.id,
                  status: "queued",
                });
              }
            });
          } else {
            // Fallback: Round-robin assignment
            createdContentItems.forEach((contentItem) => {
              for (let i = 0; i < enginesPerContent; i++) {
                const engine = availableEngines[i % availableEngines.length];
                jobValues.push({
                  contentItemId: contentItem.id,
                  engineId: engine.id,
                  status: "queued",
                });
              }
            });
          }

          // Insert jobs in bulk
          jobs = await tx.insert(publishJobs).values(jobValues).returning();
        }
      }

      return { campaign, contentItems: createdContentItems, jobs };
    }).then(async (result) => {
      // After transaction commits, enqueue jobs if any
      if (result.jobs && result.jobs.length > 0) {
        const jobIds = result.jobs.map((j) => j.id);
        const queueResult = await enqueueMultipleJobs(jobIds);
        
        // If queue fails, log but don't fail the entire operation
        if (!queueResult.success) {
          console.warn(
            `[Storage] Failed to enqueue ${jobIds.length} jobs for campaign ${result.campaign.id}:`,
            queueResult.error
          );
        }
      }
      
      return result;
    });
  }

  async addContentItemsWithJobs(data: {
    campaignId: string;
    content: Array<{ title: string; content: string; slug?: string; language?: string }>;
    autoPublish?: boolean;
    enginesPerContent?: number;
    targetEngines?: string[];
  }): Promise<{
    contentItems: ContentItem[];
    jobs?: PublishJob[];
  }> {
    return await db.transaction(async (tx) => {
      // 1. Verify campaign exists
      const [campaign] = await tx
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, data.campaignId))
        .limit(1);
      
      if (!campaign) {
        throw new Error("Campaign not found");
      }

      // 2. Insert content items in bulk
      const contentValues = data.content.map((item) => ({
        campaignId: data.campaignId,
        title: item.title,
        htmlBody: item.content,
        slug: item.slug,
        language: item.language || "en",
      }));
      
      const createdContentItems: ContentItem[] = await tx
        .insert(contentItems)
        .values(contentValues)
        .returning();

      // 3. Update campaign totalItems count
      await tx
        .update(campaigns)
        .set({
          totalItems: sql`${campaigns.totalItems} + ${data.content.length}`,
        })
        .where(eq(campaigns.id, data.campaignId));

      // 4. If autoPublish, create jobs and enqueue them
      let jobs: PublishJob[] | undefined = undefined;

      if (data.autoPublish) {
        // Get available engines
        let availableEngines = await tx
          .select()
          .from(engines)
          .where(eq(engines.isActive, true));

        // Filter by targetEngines if provided
        if (data.targetEngines && data.targetEngines.length > 0) {
          availableEngines = availableEngines.filter((e) =>
            data.targetEngines!.includes(e.id)
          );
        }

        if (availableEngines.length > 0) {
          const enginesPerContent = data.enginesPerContent || 1;
          const jobValues: InsertPublishJob[] = [];

          // Check if campaign has a distribution template
          let templateAllocations: Record<string, number> | null = null;

          if (campaign.distributionTemplateId) {
            const [template] = await tx
              .select()
              .from(distributionTemplates)
              .where(eq(distributionTemplates.id, campaign.distributionTemplateId));
            if (template) {
              templateAllocations = template.allocations as Record<string, number>;
            }
          }

          if (templateAllocations) {
            // Template-based distribution
            const enginesByType: Record<string, typeof availableEngines> = {};
            availableEngines.forEach((e) => {
              if (!enginesByType[e.type]) enginesByType[e.type] = [];
              enginesByType[e.type].push(e);
            });

            const roundRobinCounters: Record<string, number> = {};

            createdContentItems.forEach((contentItem) => {
              for (let i = 0; i < enginesPerContent; i++) {
                const engine = this.pickEngineByTemplate(templateAllocations!, enginesByType, roundRobinCounters, availableEngines);
                jobValues.push({
                  contentItemId: contentItem.id,
                  engineId: engine.id,
                  status: "queued",
                });
              }
            });
          } else {
            // Fallback: Round-robin assignment
            createdContentItems.forEach((contentItem) => {
              for (let i = 0; i < enginesPerContent; i++) {
                const engine = availableEngines[i % availableEngines.length];
                jobValues.push({
                  contentItemId: contentItem.id,
                  engineId: engine.id,
                  status: "queued",
                });
              }
            });
          }

          // Insert jobs in bulk
          jobs = await tx.insert(publishJobs).values(jobValues).returning();
        }
      }

      return { contentItems: createdContentItems, jobs };
    }).then(async (result) => {
      // After transaction commits, enqueue jobs if any
      if (result.jobs && result.jobs.length > 0) {
        const jobIds = result.jobs.map((j) => j.id);
        const queueResult = await enqueueMultipleJobs(jobIds);
        
        // If queue fails, log but don't fail the entire operation
        if (!queueResult.success) {
          console.warn(
            `[Storage] Failed to enqueue ${jobIds.length} jobs for content addition:`,
            queueResult.error
          );
        }
      }
      
      return result;
    });
  }

  async getCampaignWithStats(campaignId: string): Promise<{
    campaign: Campaign;
    stats: {
      totalContent: number;
      totalJobs: number;
      successJobs: number;
      failedJobs: number;
      pendingJobs: number;
      processingJobs: number;
    };
    recentJobs: Array<PublishJob & { 
      content?: ContentItem;
      engine?: Engine;
    }>;
  }> {
    // 1. Get campaign
    const [campaign] = await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, campaignId))
      .limit(1);
    
    if (!campaign) {
      throw new Error("Campaign not found");
    }

    // 2. Get all content items for campaign to count total content
    const allContent = await db
      .select()
      .from(contentItems)
      .where(eq(contentItems.campaignId, campaignId));
    
    // 3. Get all jobs for this campaign to calculate stats
    const allJobs = await db
      .select()
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .where(eq(contentItems.campaignId, campaignId));
    
    // 4. Calculate stats
    const stats = {
      totalContent: allContent.length,
      totalJobs: allJobs.length,
      successJobs: allJobs.filter(j => j.publish_jobs.status === "success").length,
      failedJobs: allJobs.filter(j => j.publish_jobs.status === "failed").length,
      pendingJobs: allJobs.filter(j => j.publish_jobs.status === "queued").length,
      processingJobs: allJobs.filter(j => j.publish_jobs.status === "processing").length,
    };

    // 5. Get recent 20 jobs with relations
    const recentJobsData = await db
      .select()
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .leftJoin(engines, eq(publishJobs.engineId, engines.id))
      .where(eq(contentItems.campaignId, campaignId))
      .orderBy(desc(publishJobs.createdAt))
      .limit(20);
    
    const recentJobs = recentJobsData.map(row => ({
      ...row.publish_jobs,
      content: row.content_items,
      engine: row.engines || undefined,
    }));

    return {
      campaign,
      stats,
      recentJobs,
    };
  }

  // Content Items
  async getAllContentItems(): Promise<ContentItem[]> {
    return await db.select().from(contentItems).orderBy(desc(contentItems.createdAt));
  }

  async getContentItem(id: string): Promise<ContentItem | undefined> {
    const [item] = await db.select().from(contentItems).where(eq(contentItems.id, id));
    return item || undefined;
  }

  async getContentItemsByCampaign(campaignId: string): Promise<ContentItem[]> {
    return await db
      .select()
      .from(contentItems)
      .where(eq(contentItems.campaignId, campaignId))
      .orderBy(desc(contentItems.createdAt));
  }

  async createContentItem(item: InsertContentItem): Promise<ContentItem> {
    const [created] = await db.insert(contentItems).values(item).returning();
    
    // Update campaign total items
    await db
      .update(campaigns)
      .set({ totalItems: sql`${campaigns.totalItems} + 1` })
      .where(eq(campaigns.id, item.campaignId));
    
    return created;
  }

  // Publish Jobs
  async getAllPublishJobs(): Promise<PublishJob[]> {
    return await db.select().from(publishJobs).orderBy(desc(publishJobs.createdAt));
  }

  async getRecentPublishJobs(limit: number): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .orderBy(desc(publishJobs.createdAt))
      .limit(limit);
  }

  async getPublishJob(id: string): Promise<PublishJob | undefined> {
    const [job] = await db.select().from(publishJobs).where(eq(publishJobs.id, id));
    return job || undefined;
  }

  async getPublishJobByUrl(url: string): Promise<PublishJob | undefined> {
    const [job] = await db.select().from(publishJobs).where(eq(publishJobs.publishedUrl, url));
    return job || undefined;
  }

  async getQueuedJobs(limit: number): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .where(eq(publishJobs.status, "queued"))
      .orderBy(publishJobs.createdAt)
      .limit(limit);
  }

  async getJobsForCampaign(campaignId: string): Promise<PublishJob[]> {
    const jobs = await db
      .select({
        id: publishJobs.id,
        contentItemId: publishJobs.contentItemId,
        engineId: publishJobs.engineId,
        domainId: publishJobs.domainId,
        status: publishJobs.status,
        publishedUrl: publishJobs.publishedUrl,
        errorMessage: publishJobs.errorMessage,
        retryCount: publishJobs.retryCount,
        createdAt: publishJobs.createdAt,
        startedAt: publishJobs.startedAt,
        completedAt: publishJobs.completedAt,
      })
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .where(eq(contentItems.campaignId, campaignId))
      .orderBy(desc(publishJobs.createdAt));
    return jobs;
  }

  async createPublishJob(job: InsertPublishJob): Promise<PublishJob> {
    // CRITICAL: Insert job to DB first, BEFORE attempting to enqueue
    // This ensures job creation always succeeds regardless of queue availability
    const [created] = await db.insert(publishJobs).values(job).returning();
    
    // AFTER successful DB commit, try to enqueue (outside transaction scope)
    // This way Redis failures don't block job creation
    const result = await enqueueJob(created.id);
    if (result.success) {
      console.log(`[Storage] Job ${created.id} created and enqueued`);
    } else {
      console.warn(`[Storage] Job ${created.id} created but not enqueued - use manual processing. Reason: ${result.error}`);
    }
    
    return created;
  }

  async updatePublishJob(id: string, updates: Partial<PublishJob>): Promise<PublishJob | undefined> {
    const [updated] = await db
      .update(publishJobs)
      .set(updates)
      .where(eq(publishJobs.id, id))
      .returning();
    
    // If job status changed to success or failed, update campaign stats
    if (updated && (updates.status === "success" || updates.status === "failed")) {
      const contentItem = await db
        .select()
        .from(contentItems)
        .where(eq(contentItems.id, updated.contentItemId))
        .limit(1);
      
      if (contentItem[0]) {
        if (updates.status === "success") {
          await db
            .update(campaigns)
            .set({ completedItems: sql`${campaigns.completedItems} + 1` })
            .where(eq(campaigns.id, contentItem[0].campaignId));
        } else if (updates.status === "failed") {
          await db
            .update(campaigns)
            .set({ failedItems: sql`${campaigns.failedItems} + 1` })
            .where(eq(campaigns.id, contentItem[0].campaignId));
        }
      }
    }
    
    return updated || undefined;
  }

  async getJobWithRelations(jobId: string): Promise<{
    job: PublishJob;
    content: ContentItem;
    engine: Engine | undefined;
  } | null> {
    const result = await db
      .select()
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .leftJoin(engines, eq(publishJobs.engineId, engines.id))
      .where(eq(publishJobs.id, jobId))
      .limit(1);
    
    if (result.length === 0) {
      return null;
    }

    return {
      job: result[0].publish_jobs,
      content: result[0].content_items,
      engine: result[0].engines || undefined,
    };
  }

  // Indexing Submissions
  async createIndexingSubmission(submission: InsertIndexingSubmission): Promise<IndexingSubmission> {
    const [created] = await db.insert(indexingSubmissions).values(submission).returning();
    return created;
  }

  async updateIndexingSubmission(
    id: string,
    data: {
      status?: string;
      responseData?: any;
      errorMessage?: string;
    }
  ): Promise<void> {
    await db
      .update(indexingSubmissions)
      .set({
        status: data.status,
        responseData: data.responseData,
        errorMessage: data.errorMessage,
      })
      .where(eq(indexingSubmissions.id, id));
  }

  async getIndexingSubmission(id: string): Promise<IndexingSubmission | undefined> {
    const [submission] = await db
      .select()
      .from(indexingSubmissions)
      .where(eq(indexingSubmissions.id, id));
    return submission || undefined;
  }

  async getAllIndexingSubmissions(filters?: { status?: string; service?: string; url?: string; limit?: number; offset?: number }): Promise<IndexingSubmission[]> {
    let query = db.select().from(indexingSubmissions);

    const conditions = [];
    if (filters?.status) {
      conditions.push(eq(indexingSubmissions.status, filters.status));
    }
    if (filters?.service) {
      conditions.push(eq(indexingSubmissions.service, filters.service));
    }
    if (filters?.url) {
      conditions.push(like(indexingSubmissions.url, `%${filters.url}%`));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    query = query.orderBy(
      desc(indexingSubmissions.submittedAt),
      desc(indexingSubmissions.id)
    ) as any;

    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }

    if (filters?.offset) {
      query = query.offset(filters.offset) as any;
    }

    return await query;
  }

  async getIndexingSubmissionsByJob(publishJobId: string): Promise<IndexingSubmission[]> {
    return await db
      .select()
      .from(indexingSubmissions)
      .where(eq(indexingSubmissions.publishJobId, publishJobId))
      .orderBy(desc(indexingSubmissions.submittedAt));
  }

  async getIndexingStats(): Promise<{ total: number; byStatus: Record<string, number>; todayCount: number }> {
    // Get total count
    const totalResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(indexingSubmissions);
    const total = Number(totalResult[0]?.count || 0);

    // Get count by status
    const statusResults = await db
      .select({
        status: indexingSubmissions.status,
        count: sql<number>`count(*)`,
      })
      .from(indexingSubmissions)
      .groupBy(indexingSubmissions.status);

    const byStatus: Record<string, number> = {};
    statusResults.forEach(r => {
      byStatus[r.status] = Number(r.count);
    });

    // Get today's count (submissions from the last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(indexingSubmissions)
      .where(sql`${indexingSubmissions.submittedAt} >= ${oneDayAgo}`);
    const todayCount = Number(todayResult[0]?.count || 0);

    return {
      total,
      byStatus,
      todayCount,
    };
  }

  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    // Get total posts today across all engines
    const postsTodayResult = await db
      .select({ total: sql<number>`sum(${engines.postsToday})` })
      .from(engines);
    const postsToday = Number(postsTodayResult[0]?.total || 0);

    // Get active engines count
    const activeEnginesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(engines)
      .where(eq(engines.isActive, true));
    const activeEngines = Number(activeEnginesResult[0]?.count || 0);

    // Calculate error rate
    const errorStatsResult = await db
      .select({ 
        totalErrors: sql<number>`sum(${engines.errorCount})`,
        totalPosts: sql<number>`sum(${engines.postsToday})`,
      })
      .from(engines);
    
    const totalErrors = Number(errorStatsResult[0]?.totalErrors || 0);
    const totalPosts = Number(errorStatsResult[0]?.totalPosts || 0);
    const errorRate = totalPosts > 0 ? (totalErrors / (totalPosts + totalErrors)) * 100 : 0;

    // Get active campaigns count
    const activeCampaignsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(campaigns)
      .where(eq(campaigns.status, "running"));
    const activeCampaigns = Number(activeCampaignsResult[0]?.count || 0);

    // Get indexing stats
    const indexingStats = await this.getIndexingStats();
    const urlsIndexedToday = indexingStats.todayCount;
    
    // Calculate indexing success rate
    const totalIndexingSubmissions = indexingStats.total;
    const successfulSubmissions = indexingStats.byStatus['success'] || 0;
    const indexingSuccessRate = totalIndexingSubmissions > 0 
      ? (successfulSubmissions / totalIndexingSubmissions) * 100 
      : 0;

    return {
      postsToday,
      activeEngines,
      errorRate,
      activeCampaigns,
      urlsIndexedToday,
      indexingSuccessRate,
    };
  }

  async getFleetHealthMetrics(): Promise<FleetHealthMetrics> {
    // 1. Total engines by status
    const allEngines = await db.select().from(engines);
    const activeCount = allEngines.filter(e => e.isActive).length;
    const pausedCount = allEngines.filter(e => !e.isActive && e.errorCount === 0).length;
    const disabledCount = allEngines.filter(e => !e.isActive && e.errorCount > 0).length;

    // 2. Today's job statistics (jobs from last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayJobs = await db
      .select()
      .from(publishJobs)
      .where(sql`${publishJobs.createdAt} >= ${oneDayAgo}`);
    
    const totalPublishes = todayJobs.length;
    const successful = todayJobs.filter(j => j.status === 'success').length;
    const failed = todayJobs.filter(j => j.status === 'failed').length;
    const successRate = totalPublishes > 0 ? (successful / totalPublishes) * 100 : 0;

    // 3. Engines approaching limits (>80% of daily limit)
    const approachingLimits = allEngines
      .filter(e => {
        const usagePercent = (e.postsToday / e.maxDailyPosts) * 100;
        return usagePercent > 80 && e.isActive;
      })
      .map(e => ({
        engineId: e.id,
        name: e.name,
        usage: e.postsToday,
        limit: e.maxDailyPosts,
        usagePercent: (e.postsToday / e.maxDailyPosts) * 100,
      }))
      .sort((a, b) => b.usagePercent - a.usagePercent);

    // 4. Engines with recent failures (errorCount > 5)
    const recentFailures = allEngines
      .filter(e => e.errorCount > 5)
      .map(e => ({
        engineId: e.id,
        name: e.name,
        failureCount: e.errorCount,
      }))
      .sort((a, b) => b.failureCount - a.failureCount);

    // 5. Performance by platform - aggregate jobs by engine type
    const jobsByEngineResult = await db
      .select({
        engineId: publishJobs.engineId,
        status: publishJobs.status,
        count: sql<number>`count(*)`,
      })
      .from(publishJobs)
      .groupBy(publishJobs.engineId, publishJobs.status);

    // Map engine IDs to types
    const engineTypes = new Map(allEngines.map(e => [e.id, e.type]));
    const platformStats: Record<string, { total: number; success: number; rate: number }> = {};

    for (const row of jobsByEngineResult) {
      if (!row.engineId) continue;
      
      const platform = engineTypes.get(row.engineId) || 'unknown';
      if (!platformStats[platform]) {
        platformStats[platform] = { total: 0, success: 0, rate: 0 };
      }
      
      const count = Number(row.count);
      platformStats[platform].total += count;
      if (row.status === 'success') {
        platformStats[platform].success += count;
      }
    }

    // Calculate success rates for platforms
    for (const platform in platformStats) {
      const stats = platformStats[platform];
      stats.rate = stats.total > 0 ? (stats.success / stats.total) * 100 : 0;
    }

    // 6. Top performers - engines with best success rates (min 10 jobs)
    const engineJobStats = await db
      .select({
        engineId: publishJobs.engineId,
        total: sql<number>`count(*)`,
        successful: sql<number>`count(*) filter (where ${publishJobs.status} = 'success')`,
      })
      .from(publishJobs)
      .groupBy(publishJobs.engineId);

    const topPerformers = engineJobStats
      .map(stat => {
        if (!stat.engineId) return null;
        const engine = allEngines.find(e => e.id === stat.engineId);
        if (!engine) return null;
        
        const totalJobs = Number(stat.total);
        const successfulJobs = Number(stat.successful);
        const successRate = totalJobs > 0 ? (successfulJobs / totalJobs) * 100 : 0;
        
        return {
          id: engine.id,
          name: engine.name,
          platform: engine.type,
          successRate,
          totalJobs,
        };
      })
      .filter(e => e !== null && e.totalJobs >= 10)
      .sort((a, b) => b!.successRate - a!.successRate)
      .slice(0, 10) as Array<{
        id: string;
        name: string;
        platform: string;
        successRate: number;
        totalJobs: number;
      }>;

    // 7. Problem engines - engines with low success rates or high recent failures
    const problemEngines = engineJobStats
      .map(stat => {
        if (!stat.engineId) return null;
        const engine = allEngines.find(e => e.id === stat.engineId);
        if (!engine) return null;
        
        const totalJobs = Number(stat.total);
        const successfulJobs = Number(stat.successful);
        const successRate = totalJobs > 0 ? (successfulJobs / totalJobs) * 100 : 0;
        
        return {
          id: engine.id,
          name: engine.name,
          platform: engine.type,
          successRate,
          recentFailures: engine.errorCount,
          totalJobs,
        };
      })
      .filter(e => e !== null && e.totalJobs >= 5 && (e.successRate < 80 || e.recentFailures > 5))
      .sort((a, b) => {
        // Sort by worst success rate first, then by failure count
        if (Math.abs(a!.successRate - b!.successRate) > 5) {
          return a!.successRate - b!.successRate;
        }
        return b!.recentFailures - a!.recentFailures;
      })
      .slice(0, 10) as Array<{
        id: string;
        name: string;
        platform: string;
        successRate: number;
        recentFailures: number;
      }>;

    return {
      totalEngines: {
        active: activeCount,
        paused: pausedCount,
        disabled: disabledCount,
      },
      todayStats: {
        totalPublishes,
        successful,
        failed,
        successRate,
      },
      engineHealth: {
        approachingLimits,
        recentFailures,
      },
      performanceByPlatform: platformStats,
      topPerformers,
      problemEngines,
    };
  }

  // Health & Automation
  async checkEngineHealth(engineId: string): Promise<void> {
    const engine = await this.getEngine(engineId);
    
    if (!engine) {
      console.error(`[HealthCheck] Engine ${engineId} not found`);
      return;
    }

    // Calculate error rate for this engine
    const totalAttempts = engine.postsToday + engine.errorCount;
    const errorRate = totalAttempts > 0 ? (engine.errorCount / totalAttempts) * 100 : 0;

    console.log(`[HealthCheck] Engine ${engine.name} (${engine.id}): ${engine.errorCount} errors, ${engine.postsToday} posts, ${errorRate.toFixed(2)}% error rate`);

    // Auto-pause if error count > 10 AND error rate > 20%
    if (engine.errorCount > 10 && errorRate > 20) {
      console.warn(`[HealthCheck] Auto-pausing engine ${engine.name} (${engine.id}) - High error rate: ${errorRate.toFixed(2)}%`);
      
      await this.updateEngine(engineId, {
        isActive: false,
      });
    }
  }

  async updateCampaignStatus(campaignId: string): Promise<void> {
    const campaign = await this.getCampaign(campaignId);
    
    if (!campaign) {
      console.error(`[CampaignStatus] Campaign ${campaignId} not found`);
      return;
    }

    const currentStatus = campaign.status;
    let newStatus = currentStatus;
    const updates: Partial<Campaign> = {};

    // Change to "running" when first job starts processing (and status is pending)
    if (currentStatus === "pending") {
      newStatus = "running";
      updates.status = "running";
      updates.startedAt = new Date();
      console.log(`[CampaignStatus] Campaign ${campaign.name} (${campaignId}): pending → running`);
    }

    // Change to "completed" when all items are completed
    if (campaign.completedItems === campaign.totalItems && campaign.totalItems > 0) {
      newStatus = "completed";
      updates.status = "completed";
      updates.completedAt = new Date();
      console.log(`[CampaignStatus] Campaign ${campaign.name} (${campaignId}): ${currentStatus} → completed (${campaign.completedItems}/${campaign.totalItems})`);
    }

    // Change to "failed" if more than 50% failed
    const failureRate = campaign.totalItems > 0 ? campaign.failedItems / campaign.totalItems : 0;
    if (failureRate > 0.5 && campaign.totalItems > 0) {
      newStatus = "failed";
      updates.status = "failed";
      updates.completedAt = new Date();
      console.log(`[CampaignStatus] Campaign ${campaign.name} (${campaignId}): ${currentStatus} → failed (${campaign.failedItems}/${campaign.totalItems} failed)`);
    }

    // Only update if status changed
    if (Object.keys(updates).length > 0) {
      await this.updateCampaign(campaignId, updates);
    }
  }

  // Feeds
  async getPublishedContentByCampaign(campaignId: string): Promise<PublishedContent[]> {
    const results = await db
      .select({
        title: contentItems.title,
        htmlBody: contentItems.htmlBody,
        publishedUrl: publishJobs.publishedUrl,
        completedAt: publishJobs.completedAt,
        campaignId: campaigns.id,
        campaignName: campaigns.name,
        targetUrl: campaigns.targetUrl,
      })
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .innerJoin(campaigns, eq(contentItems.campaignId, campaigns.id))
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(publishJobs.status, "success"),
          isNotNull(publishJobs.publishedUrl),
          isNotNull(publishJobs.completedAt)
        )
      )
      .orderBy(desc(publishJobs.completedAt));

    // Additional defensive filter - ensure URLs are non-empty absolute URLs
    return results
      .filter(r => {
        // Validate publishedUrl is absolute URL
        if (!r.publishedUrl || !r.publishedUrl.trim() || !r.publishedUrl.trim().startsWith('http')) {
          return false;
        }
        // Validate completedAt exists
        if (!r.completedAt) {
          return false;
        }
        return true;
      })
      .map(r => ({
        title: r.title,
        htmlBody: r.htmlBody,
        publishedUrl: r.publishedUrl as string,
        completedAt: r.completedAt as Date,
        campaignId: r.campaignId,
        campaignName: r.campaignName,
        targetUrl: r.targetUrl,
      }));
  }

  async getPublishedContentByDomain(domainId: string): Promise<PublishedContent[]> {
    const results = await db
      .select({
        title: contentItems.title,
        htmlBody: contentItems.htmlBody,
        publishedUrl: publishJobs.publishedUrl,
        completedAt: publishJobs.completedAt,
        campaignId: campaigns.id,
        campaignName: campaigns.name,
        targetUrl: campaigns.targetUrl,
      })
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .innerJoin(campaigns, eq(contentItems.campaignId, campaigns.id))
      .where(
        and(
          eq(publishJobs.domainId, domainId),
          eq(publishJobs.status, "success"),
          isNotNull(publishJobs.publishedUrl),
          isNotNull(publishJobs.completedAt)
        )
      )
      .orderBy(desc(publishJobs.completedAt));

    // Additional defensive filter - ensure URLs are non-empty absolute URLs
    return results
      .filter(r => {
        // Validate publishedUrl is absolute URL
        if (!r.publishedUrl || !r.publishedUrl.trim() || !r.publishedUrl.trim().startsWith('http')) {
          return false;
        }
        // Validate completedAt exists
        if (!r.completedAt) {
          return false;
        }
        return true;
      })
      .map(r => ({
        title: r.title,
        htmlBody: r.htmlBody,
        publishedUrl: r.publishedUrl as string,
        completedAt: r.completedAt as Date,
        campaignId: r.campaignId,
        campaignName: r.campaignName,
        targetUrl: r.targetUrl,
      }));
  }

  async getAllPublishedContent(): Promise<PublishedContent[]> {
    const results = await db
      .select({
        title: contentItems.title,
        htmlBody: contentItems.htmlBody,
        publishedUrl: publishJobs.publishedUrl,
        completedAt: publishJobs.completedAt,
        campaignId: campaigns.id,
        campaignName: campaigns.name,
        targetUrl: campaigns.targetUrl,
      })
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .innerJoin(campaigns, eq(contentItems.campaignId, campaigns.id))
      .where(
        and(
          eq(publishJobs.status, "success"),
          isNotNull(publishJobs.publishedUrl),
          isNotNull(publishJobs.completedAt)
        )
      )
      .orderBy(desc(publishJobs.completedAt));

    // Additional defensive filter - ensure URLs are non-empty absolute URLs
    return results
      .filter(r => {
        // Validate publishedUrl is absolute URL
        if (!r.publishedUrl || !r.publishedUrl.trim() || !r.publishedUrl.trim().startsWith('http')) {
          return false;
        }
        // Validate completedAt exists
        if (!r.completedAt) {
          return false;
        }
        return true;
      })
      .map(r => ({
        title: r.title,
        htmlBody: r.htmlBody,
        publishedUrl: r.publishedUrl as string,
        completedAt: r.completedAt as Date,
        campaignId: r.campaignId,
        campaignName: r.campaignName,
        targetUrl: r.targetUrl,
      }));
  }

  // Re-indexing
  async getSuccessfulPublishJobsForContent(contentItemId: string): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .where(
        and(
          eq(publishJobs.contentItemId, contentItemId),
          eq(publishJobs.status, "success"),
          isNotNull(publishJobs.publishedUrl)
        )
      )
      .orderBy(desc(publishJobs.completedAt));
  }

  async getSuccessfulPublishJobsForCampaign(campaignId: string): Promise<PublishJob[]> {
    return await db
      .select({
        id: publishJobs.id,
        contentItemId: publishJobs.contentItemId,
        engineId: publishJobs.engineId,
        domainId: publishJobs.domainId,
        status: publishJobs.status,
        publishedUrl: publishJobs.publishedUrl,
        errorMessage: publishJobs.errorMessage,
        retryCount: publishJobs.retryCount,
        createdAt: publishJobs.createdAt,
        startedAt: publishJobs.startedAt,
        completedAt: publishJobs.completedAt,
      })
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .where(
        and(
          eq(contentItems.campaignId, campaignId),
          eq(publishJobs.status, "success"),
          isNotNull(publishJobs.publishedUrl)
        )
      )
      .orderBy(desc(publishJobs.completedAt));
  }

  // Risk Scoring
  async calculateEngineRiskScore(engineId: string): Promise<number> {
    const engine = await this.getEngine(engineId);
    if (!engine) {
      return 0;
    }

    const recentJobs = await db
      .select()
      .from(publishJobs)
      .where(eq(publishJobs.engineId, engineId))
      .orderBy(desc(publishJobs.createdAt))
      .limit(100);

    if (recentJobs.length === 0) {
      return 0;
    }

    const failedJobs = recentJobs.filter(j => j.status === "failed");
    const failureRate = failedJobs.length / recentJobs.length;

    let failureScore = 0;
    if (failureRate > 0.5) {
      failureScore = 60;
    } else if (failureRate > 0.2) {
      failureScore = 40;
    } else if (failureRate > 0.05) {
      failureScore = 20;
    }

    const velocityPercent = engine.postsToday / engine.maxDailyPosts;
    let velocityScore = 0;
    if (velocityPercent >= 0.9) {
      velocityScore = 30;
    } else if (velocityPercent >= 0.8) {
      velocityScore = 20;
    }

    let consecutiveFailures = 0;
    for (const job of recentJobs) {
      if (job.status === "failed") {
        consecutiveFailures++;
      } else if (job.status === "success") {
        break;
      }
    }

    let consecutiveScore = 0;
    if (consecutiveFailures >= 5) {
      consecutiveScore = 45;
    } else if (consecutiveFailures >= 3) {
      consecutiveScore = 30;
    } else if (consecutiveFailures >= 1) {
      consecutiveScore = 10;
    }

    const totalScore = Math.round(
      failureScore * 0.4 +
      velocityScore * 0.3 +
      consecutiveScore * 0.3
    );

    return Math.min(100, Math.max(0, totalScore));
  }

  async calculateDomainRiskScore(domainId: string): Promise<number> {
    const domain = await this.getDomain(domainId);
    if (!domain) {
      return 0;
    }

    const domainJobs = await db
      .select()
      .from(publishJobs)
      .where(eq(publishJobs.domainId, domainId))
      .orderBy(desc(publishJobs.createdAt))
      .limit(100);

    if (domainJobs.length === 0) {
      return 0;
    }

    const successJobs = domainJobs.filter(j => j.status === "success");
    const successRate = successJobs.length / domainJobs.length;
    const successScore = Math.round((1 - successRate) * 60);

    const lastSuccessJob = successJobs[0];
    let timeSinceLastSuccess = 0;
    if (lastSuccessJob && lastSuccessJob.completedAt) {
      const hoursSince = (Date.now() - new Date(lastSuccessJob.completedAt).getTime()) / (1000 * 60 * 60);
      if (hoursSince > 168) {
        timeSinceLastSuccess = 30;
      } else if (hoursSince > 72) {
        timeSinceLastSuccess = 20;
      } else if (hoursSince > 24) {
        timeSinceLastSuccess = 10;
      }
    } else if (domainJobs.length > 0) {
      timeSinceLastSuccess = 30;
    }

    const enginesUsingDomain = await db
      .select()
      .from(domains)
      .where(eq(domains.domain, domain.domain));
    
    const engineCountScore = enginesUsingDomain.length > 5 ? 10 : 0;

    const totalScore = Math.round(
      successScore * 0.6 +
      timeSinceLastSuccess * 0.3 +
      engineCountScore * 0.1
    );

    return Math.min(100, Math.max(0, totalScore));
  }

  async updateEngineRiskScore(engineId: string, score: number): Promise<void> {
    await db
      .update(engines)
      .set({ riskScore: score })
      .where(eq(engines.id, engineId));
  }

  async updateDomainRiskScore(domainId: string, score: number): Promise<void> {
    await db
      .update(domains)
      .set({ riskScore: score })
      .where(eq(domains.id, domainId));
  }

  // Safety Checks
  async createSafetyCheck(check: InsertSafetyCheck): Promise<SafetyCheck> {
    const [created] = await db.insert(safetyChecks).values(check).returning();
    return created;
  }

  async getSafetyChecksForContent(contentItemId: string): Promise<SafetyCheck[]> {
    return await db
      .select()
      .from(safetyChecks)
      .where(eq(safetyChecks.contentItemId, contentItemId))
      .orderBy(desc(safetyChecks.checkedAt));
  }

  async getSafetyChecksForCampaign(campaignId: string): Promise<SafetyCheck[]> {
    return await db
      .select()
      .from(safetyChecks)
      .where(eq(safetyChecks.campaignId, campaignId))
      .orderBy(desc(safetyChecks.checkedAt));
  }

  async getAllSafetyChecks(filters?: { severity?: string; checkType?: string; passed?: boolean; limit?: number }): Promise<SafetyCheck[]> {
    let query = db.select().from(safetyChecks);

    const conditions = [];
    if (filters?.severity) {
      conditions.push(eq(safetyChecks.severity, filters.severity));
    }
    if (filters?.checkType) {
      conditions.push(eq(safetyChecks.checkType, filters.checkType));
    }
    if (filters?.passed !== undefined) {
      conditions.push(eq(safetyChecks.passed, filters.passed));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    query = query.orderBy(desc(safetyChecks.checkedAt)) as any;

    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }

    return await query;
  }

  // Publishing Patterns
  async createPublishingPattern(pattern: InsertPublishingPattern): Promise<PublishingPattern> {
    const [created] = await db.insert(publishingPatterns).values(pattern).returning();
    return created;
  }

  async getPatternsByEngine(engineId: string): Promise<PublishingPattern[]> {
    return await db
      .select()
      .from(publishingPatterns)
      .where(eq(publishingPatterns.engineId, engineId))
      .orderBy(desc(publishingPatterns.detectedAt));
  }

  async getPatternsByCampaign(campaignId: string): Promise<PublishingPattern[]> {
    return await db
      .select()
      .from(publishingPatterns)
      .where(eq(publishingPatterns.campaignId, campaignId))
      .orderBy(desc(publishingPatterns.detectedAt));
  }

  async getAnomalousPatterns(threshold: number): Promise<PublishingPattern[]> {
    return await db
      .select()
      .from(publishingPatterns)
      .where(sql`${publishingPatterns.anomalyScore} >= ${threshold}`)
      .orderBy(desc(publishingPatterns.anomalyScore));
  }

  async getAllPatterns(filters?: { timeWindow?: string; patternType?: string; limit?: number }): Promise<PublishingPattern[]> {
    let query = db.select().from(publishingPatterns);

    const conditions = [];
    if (filters?.timeWindow) {
      conditions.push(eq(publishingPatterns.timeWindow, filters.timeWindow));
    }
    if (filters?.patternType) {
      conditions.push(eq(publishingPatterns.patternType, filters.patternType));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    query = query.orderBy(desc(publishingPatterns.detectedAt)) as any;

    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }

    return await query;
  }

  async getJobsForEngineInTimeWindow(engineId: string, startDate: Date, endDate: Date): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .where(
        and(
          eq(publishJobs.engineId, engineId),
          sql`${publishJobs.createdAt} >= ${startDate}`,
          sql`${publishJobs.createdAt} <= ${endDate}`
        )
      )
      .orderBy(publishJobs.createdAt);
  }

  async getJobsForCampaignInTimeWindow(campaignId: string, startDate: Date, endDate: Date): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .innerJoin(contentItems, eq(publishJobs.contentItemId, contentItems.id))
      .where(
        and(
          eq(contentItems.campaignId, campaignId),
          sql`${publishJobs.createdAt} >= ${startDate}`,
          sql`${publishJobs.createdAt} <= ${endDate}`
        )
      )
      .orderBy(publishJobs.createdAt)
      .then(results => results.map(r => r.publish_jobs));
  }

  // RSS Pings
  async createRssPing(ping: InsertRssPing): Promise<RssPing> {
    const [created] = await db.insert(rssPings).values(ping).returning();
    return created;
  }

  async getRssPingsForJob(publishJobId: string): Promise<RssPing[]> {
    return await db
      .select()
      .from(rssPings)
      .where(eq(rssPings.publishJobId, publishJobId))
      .orderBy(desc(rssPings.pingedAt));
  }

  async getRecentRssPings(limit: number): Promise<RssPing[]> {
    return await db
      .select()
      .from(rssPings)
      .orderBy(desc(rssPings.pingedAt))
      .limit(limit);
  }

  async getAllRssPings(filters?: { service?: string; status?: string; limit?: number }): Promise<RssPing[]> {
    let query = db.select().from(rssPings);

    const conditions = [];
    if (filters?.service) {
      conditions.push(eq(rssPings.service, filters.service));
    }
    if (filters?.status) {
      conditions.push(eq(rssPings.status, filters.status));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    query = query.orderBy(desc(rssPings.pingedAt)) as any;

    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }

    return await query;
  }

  // Indexing Configuration
  async getIndexingConfig(): Promise<IndexingConfig> {
    // Get the config record (should be only one)
    const configs = await db.select().from(indexingConfig).limit(1);
    
    if (configs.length > 0) {
      return configs[0];
    }
    
    // No config exists, create default
    const defaultConfig: InsertIndexingConfig = {
      strategy: 'staggered',
      batchSize: 100,
      minDelay: 5000,
      maxDelay: 30000,
      randomizeDelay: true,
      maxRetries: 3,
    };
    
    const [created] = await db.insert(indexingConfig).values(defaultConfig).returning();
    return created;
  }

  async updateIndexingConfig(updates: Partial<InsertIndexingConfig>): Promise<IndexingConfig> {
    // Get existing config
    const existing = await this.getIndexingConfig();
    
    // Update it
    const [updated] = await db
      .update(indexingConfig)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(indexingConfig.id, existing.id))
      .returning();
    
    return updated;
  }

  // Pending Index URLs (Queue)
  async addPendingIndexUrl(data: InsertPendingIndexUrl): Promise<PendingIndexUrl> {
    const [created] = await db.insert(pendingIndexUrls).values(data).returning();
    return created;
  }

  async getPendingIndexUrls(limit: number): Promise<PendingIndexUrl[]> {
    return await db
      .select()
      .from(pendingIndexUrls)
      .orderBy(desc(pendingIndexUrls.priority), pendingIndexUrls.createdAt)
      .limit(limit);
  }

  async getPendingIndexUrlsCount(): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(pendingIndexUrls);
    return Number(result[0]?.count || 0);
  }

  async removePendingIndexUrl(id: string): Promise<void> {
    await db.delete(pendingIndexUrls).where(eq(pendingIndexUrls.id, id));
  }

  async updatePendingIndexUrl(id: string, data: Partial<PendingIndexUrl>): Promise<void> {
    await db
      .update(pendingIndexUrls)
      .set(data)
      .where(eq(pendingIndexUrls.id, id));
  }

  async clearPendingIndexUrls(): Promise<number> {
    const result = await db.delete(pendingIndexUrls).returning();
    return result.length;
  }

  // Support Conversations
  async createSupportConversation(data: InsertSupportConversation): Promise<SupportConversation> {
    const [created] = await db.insert(supportConversations).values(data).returning();
    return created;
  }

  async createSupportMessage(data: InsertSupportMessage): Promise<SupportMessage> {
    const [created] = await db.insert(supportMessages).values(data).returning();
    
    // Update conversation's updatedAt timestamp
    await db
      .update(supportConversations)
      .set({ updatedAt: new Date() })
      .where(eq(supportConversations.id, data.conversationId));
    
    return created;
  }

  async getConversationMessages(conversationId: number): Promise<SupportMessage[]> {
    return await db
      .select()
      .from(supportMessages)
      .where(eq(supportMessages.conversationId, conversationId))
      .orderBy(supportMessages.createdAt);
  }

  async getSupportConversation(id: number): Promise<SupportConversation | undefined> {
    const [conversation] = await db
      .select()
      .from(supportConversations)
      .where(eq(supportConversations.id, id));
    return conversation || undefined;
  }

  // Diagnostic Issues
  async getDiagnosticIssues(filters?: { severity?: string; status?: string; engineId?: string; issueType?: string; limit?: number }): Promise<DiagnosticIssue[]> {
    let query = db.select().from(diagnosticIssues);
    
    const conditions = [];
    if (filters?.severity) {
      conditions.push(eq(diagnosticIssues.severity, filters.severity));
    }
    if (filters?.status) {
      conditions.push(eq(diagnosticIssues.status, filters.status));
    }
    if (filters?.engineId) {
      conditions.push(eq(diagnosticIssues.engineId, filters.engineId));
    }
    if (filters?.issueType) {
      conditions.push(eq(diagnosticIssues.issueType, filters.issueType));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(diagnosticIssues.detectedAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    
    return await query;
  }

  async getDiagnosticIssue(id: number): Promise<DiagnosticIssue | undefined> {
    const [issue] = await db
      .select()
      .from(diagnosticIssues)
      .where(eq(diagnosticIssues.id, id));
    return issue || undefined;
  }

  async createDiagnosticIssue(data: InsertDiagnosticIssue): Promise<DiagnosticIssue> {
    const [created] = await db.insert(diagnosticIssues).values(data).returning();
    return created;
  }

  async updateDiagnosticIssue(id: number, data: Partial<InsertDiagnosticIssue>): Promise<void> {
    await db
      .update(diagnosticIssues)
      .set(data)
      .where(eq(diagnosticIssues.id, id));
  }

  // Repair Actions
  async createRepairAction(data: InsertRepairAction): Promise<RepairAction> {
    const [created] = await db.insert(repairActions).values(data).returning();
    return created;
  }

  async getRepairActionsForIssue(issueId: number): Promise<RepairAction[]> {
    return await db
      .select()
      .from(repairActions)
      .where(eq(repairActions.issueId, issueId))
      .orderBy(desc(repairActions.executedAt));
  }

  async getRecentRepairActions(limit: number): Promise<RepairAction[]> {
    return await db
      .select()
      .from(repairActions)
      .orderBy(desc(repairActions.executedAt))
      .limit(limit);
  }

  // System Alerts
  async getSystemAlerts(filters?: { severity?: string; alertType?: string; acknowledged?: boolean; limit?: number }): Promise<SystemAlert[]> {
    let query = db.select().from(systemAlerts);
    
    const conditions = [];
    if (filters?.severity) {
      conditions.push(eq(systemAlerts.severity, filters.severity));
    }
    if (filters?.alertType) {
      conditions.push(eq(systemAlerts.alertType, filters.alertType));
    }
    if (filters?.acknowledged !== undefined) {
      conditions.push(eq(systemAlerts.acknowledged, filters.acknowledged));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    query = query.orderBy(desc(systemAlerts.createdAt)) as any;
    
    if (filters?.limit) {
      query = query.limit(filters.limit) as any;
    }
    
    return await query;
  }

  async createSystemAlert(data: InsertSystemAlert): Promise<SystemAlert> {
    const [created] = await db.insert(systemAlerts).values(data).returning();
    return created;
  }

  // Copilot Analyses
  async createCopilotAnalysis(data: InsertCopilotAnalysis): Promise<CopilotAnalysis> {
    const [created] = await db.insert(copilotAnalyses).values(data).returning();
    return created;
  }

  async getCopilotAnalysesForCampaign(campaignId: string): Promise<CopilotAnalysis[]> {
    return await db
      .select()
      .from(copilotAnalyses)
      .where(eq(copilotAnalyses.campaignId, campaignId))
      .orderBy(desc(copilotAnalyses.createdAt));
  }

  async getLatestCopilotAnalysis(campaignId: string): Promise<CopilotAnalysis | undefined> {
    const [analysis] = await db
      .select()
      .from(copilotAnalyses)
      .where(eq(copilotAnalyses.campaignId, campaignId))
      .orderBy(desc(copilotAnalyses.createdAt))
      .limit(1);
    return analysis || undefined;
  }

  // API Key operations
  async createApiKey(data: InsertApiKey): Promise<ApiKey> {
    const [apiKey] = await db.insert(apiKeys).values(data).returning();
    return apiKey;
  }

  async getApiKeys(): Promise<ApiKey[]> {
    return db.select().from(apiKeys).orderBy(desc(apiKeys.createdAt));
  }

  async getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined> {
    const [key] = await db.select().from(apiKeys)
      .where(eq(apiKeys.keyHash, keyHash));
    return key;
  }

  async updateApiKeyUsage(id: string): Promise<void> {
    await db.update(apiKeys)
      .set({
        lastUsedAt: new Date(),
        usageCount: sql`${apiKeys.usageCount} + 1`,
      })
      .where(eq(apiKeys.id, id));
  }

  async revokeApiKey(id: string, revokedBy: string): Promise<void> {
    await db.update(apiKeys)
      .set({
        isActive: false,
        revokedAt: new Date(),
        revokedBy,
      })
      .where(eq(apiKeys.id, id));
  }

  // Webhook operations
  async getActiveWebhooksByEvent(eventType: string): Promise<WebhookConfig[]> {
    const configs = await db
      .select()
      .from(webhookConfigs)
      .where(
        and(
          eq(webhookConfigs.isActive, true),
          sql`${eventType} = ANY(${webhookConfigs.events})`
        )
      );
    return configs;
  }

  async createWebhookDelivery(data: InsertWebhookDelivery): Promise<WebhookDelivery> {
    const [delivery] = await db
      .insert(webhookDeliveries)
      .values(data)
      .returning();
    return delivery;
  }

  async updateWebhookDelivery(id: string, data: Partial<WebhookDelivery>): Promise<void> {
    await db
      .update(webhookDeliveries)
      .set(data)
      .where(eq(webhookDeliveries.id, id));
  }

  // Webhook Config CRUD
  async getAllWebhookConfigs(): Promise<WebhookConfig[]> {
    return await db
      .select()
      .from(webhookConfigs)
      .orderBy(desc(webhookConfigs.createdAt));
  }

  async getWebhookConfigById(id: string): Promise<WebhookConfig | undefined> {
    const [config] = await db
      .select()
      .from(webhookConfigs)
      .where(eq(webhookConfigs.id, id));
    return config || undefined;
  }

  async createWebhookConfig(config: InsertWebhookConfig): Promise<WebhookConfig> {
    const [created] = await db
      .insert(webhookConfigs)
      .values(config)
      .returning();
    return created;
  }

  async updateWebhookConfig(id: string, data: Partial<WebhookConfig>): Promise<WebhookConfig | undefined> {
    const [updated] = await db
      .update(webhookConfigs)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(webhookConfigs.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteWebhookConfig(id: string): Promise<void> {
    await db
      .delete(webhookConfigs)
      .where(eq(webhookConfigs.id, id));
  }

  // Webhook Deliveries
  async getWebhookDeliveries(webhookConfigId?: string, limit: number = 50): Promise<WebhookDelivery[]> {
    let query = db.select().from(webhookDeliveries);

    if (webhookConfigId) {
      query = query.where(eq(webhookDeliveries.webhookConfigId, webhookConfigId)) as any;
    }

    query = query.orderBy(desc(webhookDeliveries.createdAt)) as any;
    query = query.limit(limit) as any;

    return await query;
  }

  async getWebhookDeliveryById(id: string): Promise<WebhookDelivery | undefined> {
    const [delivery] = await db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.id, id));
    return delivery || undefined;
  }

  async getWebhookStats(webhookConfigId: string): Promise<{
    totalDeliveries: number;
    successCount: number;
    failureCount: number;
    successRate: number;
  }> {
    const deliveries = await db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.webhookConfigId, webhookConfigId));

    const totalDeliveries = deliveries.length;
    const successCount = deliveries.filter(d => d.status === "success").length;
    const failureCount = deliveries.filter(d => d.status === "failed").length;
    const successRate = totalDeliveries > 0 ? (successCount / totalDeliveries) * 100 : 0;

    return {
      totalDeliveries,
      successCount,
      failureCount,
      successRate,
    };
  }

  async getPendingWebhookDeliveries(): Promise<WebhookDelivery[]> {
    // Get all pending deliveries with nextRetryAt in the past (stale retries)
    return await db
      .select()
      .from(webhookDeliveries)
      .where(
        and(
          eq(webhookDeliveries.status, "pending"),
          isNotNull(webhookDeliveries.nextRetryAt),
          sql`${webhookDeliveries.nextRetryAt} <= NOW()`
        )
      )
      .orderBy(asc(webhookDeliveries.nextRetryAt));
  }

  async getRecentWebhookDeliveries(limit: number = 100): Promise<WebhookDelivery[]> {
    return await db
      .select()
      .from(webhookDeliveries)
      .orderBy(desc(webhookDeliveries.createdAt))
      .limit(limit);
  }

  // Webhook CRUD (Convenience aliases)
  async getAllWebhooks(): Promise<WebhookConfig[]> {
    return await this.getAllWebhookConfigs();
  }

  async getWebhookById(id: string): Promise<WebhookConfig | undefined> {
    return await this.getWebhookConfigById(id);
  }

  async createWebhook(data: InsertWebhookConfig): Promise<WebhookConfig> {
    return await this.createWebhookConfig(data);
  }

  async updateWebhook(id: string, data: Partial<WebhookConfig>): Promise<WebhookConfig | undefined> {
    return await this.updateWebhookConfig(id, data);
  }

  async deleteWebhook(id: string): Promise<void> {
    return await this.deleteWebhookConfig(id);
  }

  private pickEngineByTemplate(
    allocations: Record<string, number>,
    enginesByType: Record<string, Engine[]>,
    roundRobinCounters: Record<string, number>,
    fallbackEngines: Engine[]
  ): Engine {
    const totalWeight = Object.values(allocations).reduce((a, b) => a + b, 0);
    if (totalWeight === 0) return fallbackEngines[0];

    const rand = Math.random() * totalWeight;
    let cumulative = 0;

    for (const [platformType, weight] of Object.entries(allocations)) {
      cumulative += weight;
      if (rand <= cumulative) {
        const enginesOfType = enginesByType[platformType];
        if (enginesOfType && enginesOfType.length > 0) {
          if (!roundRobinCounters[platformType]) roundRobinCounters[platformType] = 0;
          const idx = roundRobinCounters[platformType] % enginesOfType.length;
          roundRobinCounters[platformType]++;
          return enginesOfType[idx];
        }
        break;
      }
    }

    // Fallback: if no engines found for selected type, use any available
    if (!roundRobinCounters["_fallback"]) roundRobinCounters["_fallback"] = 0;
    const idx = roundRobinCounters["_fallback"] % fallbackEngines.length;
    roundRobinCounters["_fallback"]++;
    return fallbackEngines[idx];
  }

  // Distribution Templates
  async getAllDistributionTemplates(): Promise<DistributionTemplate[]> {
    return await db.select().from(distributionTemplates).orderBy(desc(distributionTemplates.createdAt));
  }

  async getDistributionTemplate(id: string): Promise<DistributionTemplate | undefined> {
    const [template] = await db.select().from(distributionTemplates).where(eq(distributionTemplates.id, id));
    return template || undefined;
  }

  async createDistributionTemplate(template: InsertDistributionTemplate): Promise<DistributionTemplate> {
    const [created] = await db.insert(distributionTemplates).values(template).returning();
    return created;
  }

  async updateDistributionTemplate(id: string, updates: Partial<InsertDistributionTemplate>): Promise<DistributionTemplate | undefined> {
    const [updated] = await db
      .update(distributionTemplates)
      .set(updates)
      .where(eq(distributionTemplates.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteDistributionTemplate(id: string): Promise<void> {
    await db.delete(distributionTemplates).where(eq(distributionTemplates.id, id));
  }

  async seedBuiltInTemplates(): Promise<void> {
    const existing = await db
      .select()
      .from(distributionTemplates)
      .where(eq(distributionTemplates.isBuiltIn, true));

    if (existing.length > 0) return;

    const builtInTemplates: InsertDistributionTemplate[] = [
      {
        name: "All Telegraph",
        templateType: "all_telegraph",
        description: "Maximum speed. 100% Telegraph. No limits.",
        isBuiltIn: true,
        allocations: { telegraph: 100, wordpress: 0, static_site: 0, github_gist: 0, paste_platform: 0 },
        maxConcurrency: 10,
        maxDailyTarget: 1000000,
        isActive: true,
      },
      {
        name: "Aggressive",
        templateType: "aggressive",
        description: "90% Telegraph, 10% WordPress. High volume with minimal diversity.",
        isBuiltIn: true,
        allocations: { telegraph: 90, wordpress: 10, static_site: 0, github_gist: 0, paste_platform: 0 },
        maxConcurrency: 8,
        maxDailyTarget: 500000,
        isActive: true,
      },
      {
        name: "Balanced",
        templateType: "balanced",
        description: "Organic-looking mix across platforms.",
        isBuiltIn: true,
        allocations: { telegraph: 60, wordpress: 25, static_site: 5, github_gist: 5, paste_platform: 5 },
        maxConcurrency: 5,
        maxDailyTarget: 100000,
        isActive: true,
      },
      {
        name: "Stealth",
        templateType: "stealth",
        description: "Maximum footprint diversity. Slower but harder to detect.",
        isBuiltIn: true,
        allocations: { telegraph: 40, wordpress: 35, static_site: 10, github_gist: 10, paste_platform: 5 },
        maxConcurrency: 3,
        maxDailyTarget: 50000,
        isActive: true,
      },
      {
        name: "WordPress Heavy",
        templateType: "wordpress_heavy",
        description: "Prioritizes your own WordPress sites for maximum authority.",
        isBuiltIn: true,
        allocations: { telegraph: 20, wordpress: 70, static_site: 5, github_gist: 5, paste_platform: 0 },
        maxConcurrency: 5,
        maxDailyTarget: 75000,
        isActive: true,
      },
    ];

    await db.insert(distributionTemplates).values(builtInTemplates);
  }
}

export const storage = new DatabaseStorage();

// Export indexing storage (same instance, different interface)
export const indexingStorage: IIndexingStorage = storage;
