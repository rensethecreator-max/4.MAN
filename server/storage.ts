import { 
  engines, 
  domains, 
  campaigns, 
  contentItems, 
  publishJobs,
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
  type DashboardStats,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";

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
  getQueuedJobs(limit: number): Promise<PublishJob[]>;
  createPublishJob(job: InsertPublishJob): Promise<PublishJob>;
  updatePublishJob(id: string, updates: Partial<PublishJob>): Promise<PublishJob | undefined>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;
}

export class DatabaseStorage implements IStorage {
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

  async getQueuedJobs(limit: number): Promise<PublishJob[]> {
    return await db
      .select()
      .from(publishJobs)
      .where(eq(publishJobs.status, "queued"))
      .orderBy(publishJobs.createdAt)
      .limit(limit);
  }

  async createPublishJob(job: InsertPublishJob): Promise<PublishJob> {
    const [created] = await db.insert(publishJobs).values(job).returning();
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

    return {
      postsToday,
      activeEngines,
      errorRate,
      activeCampaigns,
    };
  }
}

export const storage = new DatabaseStorage();
