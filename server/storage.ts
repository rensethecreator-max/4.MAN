import { 
  engines, 
  domains, 
  campaigns, 
  contentItems, 
  publishJobs,
  indexingSubmissions,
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
  type DashboardStats,
  type PublishedContent,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, isNotNull, like } from "drizzle-orm";
import { enqueueJob } from "./queue/publish-queue";
import { isQueueEnabled } from "./queue/config";

export interface IStorage {
  // Engines
  getAllEngines(): Promise<Engine[]>;
  getEngine(id: string): Promise<Engine | undefined>;
  createEngine(engine: InsertEngine): Promise<Engine>;
  updateEngine(id: string, updates: Partial<InsertEngine>): Promise<Engine | undefined>;
  incrementEnginePosts(id: string): Promise<void>;
  incrementEngineErrors(id: string): Promise<void>;
  resetDailyPostCounts(): Promise<void>;

  // Domains
  getAllDomains(): Promise<Domain[]>;
  getDomain(id: string): Promise<Domain | undefined>;
  createDomain(domain: InsertDomain): Promise<Domain>;
  updateDomain(id: string, updates: Partial<InsertDomain>): Promise<Domain | undefined>;

  // Campaigns
  getAllCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | undefined>;
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  updateCampaign(id: string, updates: Partial<Campaign>): Promise<Campaign | undefined>;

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
  createPublishJob(job: InsertPublishJob): Promise<PublishJob>;
  updatePublishJob(id: string, updates: Partial<PublishJob>): Promise<PublishJob | undefined>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;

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

  async updateEngine(id: string, updates: Partial<InsertEngine>): Promise<Engine | undefined> {
    const [updated] = await db
      .update(engines)
      .set(updates)
      .where(eq(engines.id, id))
      .returning();
    return updated || undefined;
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
}

export const storage = new DatabaseStorage();

// Export indexing storage (same instance, different interface)
export const indexingStorage: IIndexingStorage = storage;
