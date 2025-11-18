import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { processPublishJob } from "./job-processor";
import { 
  insertEngineSchema, 
  insertDomainSchema, 
  insertCampaignSchema, 
  insertContentItemSchema,
  insertPublishJobSchema,
} from "@shared/schema";
import { 
  enqueueJob, 
  enqueueMultipleJobs, 
  getQueueStats, 
  pauseQueue, 
  resumeQueue 
} from "./queue/publish-queue";
import { isQueueEnabled } from "./queue/config";
import { generateRSSFeed, generateSitemap, generateJSONFeed } from "./feeds/generators";

export async function registerRoutes(app: Express): Promise<Server> {
  // ===== ENGINES =====
  app.get("/api/engines", async (req, res) => {
    try {
      const engines = await storage.getAllEngines();
      res.json(engines);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/engines/:id", async (req, res) => {
    try {
      const engine = await storage.getEngine(req.params.id);
      if (!engine) {
        return res.status(404).json({ message: "Engine not found" });
      }
      res.json(engine);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/engines", async (req, res) => {
    try {
      const data = insertEngineSchema.parse(req.body);
      const engine = await storage.createEngine(data);
      res.status(201).json(engine);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/engines/:id", async (req, res) => {
    try {
      const data = insertEngineSchema.partial().parse(req.body);
      const engine = await storage.updateEngine(req.params.id, data);
      if (!engine) {
        return res.status(404).json({ message: "Engine not found" });
      }
      res.json(engine);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== DOMAINS =====
  app.get("/api/domains", async (req, res) => {
    try {
      const domains = await storage.getAllDomains();
      res.json(domains);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/domains/:id", async (req, res) => {
    try {
      const domain = await storage.getDomain(req.params.id);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      res.json(domain);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/domains", async (req, res) => {
    try {
      const data = insertDomainSchema.parse(req.body);
      const domain = await storage.createDomain(data);
      res.status(201).json(domain);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/domains/:id", async (req, res) => {
    try {
      const data = insertDomainSchema.partial().parse(req.body);
      const domain = await storage.updateDomain(req.params.id, data);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      res.json(domain);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== CAMPAIGNS =====
  app.get("/api/campaigns", async (req, res) => {
    try {
      const campaigns = await storage.getAllCampaigns();
      res.json(campaigns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/campaigns/:id", async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/campaigns", async (req, res) => {
    try {
      const data = insertCampaignSchema.parse(req.body);
      const campaign = await storage.createCampaign(data);
      res.status(201).json(campaign);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/campaigns/:id", async (req, res) => {
    try {
      const data = insertCampaignSchema.partial().parse(req.body);
      const campaign = await storage.updateCampaign(req.params.id, data);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      res.json(campaign);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== CONTENT ITEMS =====
  app.get("/api/content-items", async (req, res) => {
    try {
      const items = await storage.getAllContentItems();
      res.json(items);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/content-items/:id", async (req, res) => {
    try {
      const item = await storage.getContentItem(req.params.id);
      if (!item) {
        return res.status(404).json({ message: "Content item not found" });
      }
      res.json(item);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/content-items", async (req, res) => {
    try {
      const data = insertContentItemSchema.parse(req.body);
      const item = await storage.createContentItem(data);
      res.status(201).json(item);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== PUBLISH JOBS =====
  app.get("/api/publish-jobs", async (req, res) => {
    try {
      const jobs = await storage.getAllPublishJobs();
      res.json(jobs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/publish-jobs/recent", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const jobs = await storage.getRecentPublishJobs(limit);
      res.json(jobs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/publish-jobs/:id", async (req, res) => {
    try {
      const job = await storage.getPublishJob(req.params.id);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      res.json(job);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/publish-jobs", async (req, res) => {
    try {
      const data = insertPublishJobSchema.parse(req.body);
      const job = await storage.createPublishJob(data);
      res.status(201).json(job);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/publish-jobs/:id", async (req, res) => {
    try {
      const data = insertPublishJobSchema.partial().parse(req.body);
      const job = await storage.updatePublishJob(req.params.id, data);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      res.json(job);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Enqueue a single job
  app.post("/api/publish-jobs/:id/enqueue", async (req, res) => {
    try {
      const jobId = req.params.id;
      const job = await storage.getPublishJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      const result = await enqueueJob(jobId, req.body);
      if (result.success) {
        res.json({ message: "Job enqueued successfully", jobId });
      } else if (result.manualProcessing) {
        res.status(503).json({ 
          message: `Queue system is unavailable. ${result.error}. Use /api/publish-jobs/:id/process for manual processing.`,
          jobId,
          manualProcessing: true
        });
      } else {
        res.status(503).json({ 
          message: `Failed to enqueue job. ${result.error}`,
          jobId
        });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Manual processing endpoint - always processes directly, never enqueues
  app.post("/api/publish-jobs/:id/process", async (req, res) => {
    try {
      const jobId = req.params.id;
      const job = await storage.getPublishJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      await processPublishJob(jobId);
      res.json({ message: "Job processed successfully", jobId });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== QUEUE MANAGEMENT =====
  // Publish all content items in a campaign
  app.post("/api/campaigns/:id/publish", async (req, res) => {
    try {
      const campaignId = req.params.id;
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      // Get all content items for this campaign
      const contentItems = await storage.getContentItemsByCampaign(campaignId);
      
      if (contentItems.length === 0) {
        return res.status(400).json({ message: "No content items in campaign" });
      }

      // Get all active engines
      const engines = await storage.getAllEngines();
      const activeEngines = engines.filter(e => e.isActive);
      
      if (activeEngines.length === 0) {
        return res.status(400).json({ message: "No active engines available" });
      }

      // Get all domains
      const allDomains = await storage.getAllDomains();

      // Create jobs for each content item (auto-enqueued by storage layer)
      const jobIds: string[] = [];
      
      for (const item of contentItems) {
        // Round-robin assign engines
        const engineIndex = jobIds.length % activeEngines.length;
        const engine = activeEngines[engineIndex];
        
        // Get the first active domain for this engine
        const engineDomains = allDomains.filter(d => d.engineId === engine.id && d.isActive);
        const domainId = engineDomains.length > 0 ? engineDomains[0].id : undefined;
        
        // Create job in database (automatically enqueues via storage layer)
        const job = await storage.createPublishJob({
          contentItemId: item.id,
          engineId: engine.id,
          domainId,
          status: "queued",
        });
        
        jobIds.push(job.id);
      }
      
      res.json({ 
        message: `Created and enqueued ${jobIds.length} jobs for campaign`,
        campaignId,
        jobIds,
        jobCount: jobIds.length,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get queue statistics
  app.get("/api/queue/stats", async (req, res) => {
    try {
      const stats = await getQueueStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Pause queue
  app.post("/api/queue/pause", async (req, res) => {
    try {
      const queueEnabled = await isQueueEnabled();
      if (!queueEnabled) {
        return res.status(503).json({ message: "Queue system is disabled (Redis not available)" });
      }
      await pauseQueue();
      res.json({ message: "Queue paused successfully" });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Resume queue
  app.post("/api/queue/resume", async (req, res) => {
    try {
      const queueEnabled = await isQueueEnabled();
      if (!queueEnabled) {
        return res.status(503).json({ message: "Queue system is disabled (Redis not available)" });
      }
      await resumeQueue();
      res.json({ message: "Queue resumed successfully" });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== DASHBOARD STATS =====
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== FEEDS =====
  // Campaign RSS Feed
  app.get("/api/feeds/campaigns/:campaignId/rss.xml", async (req, res) => {
    try {
      const campaignId = req.params.campaignId;
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      const items = await storage.getPublishedContentByCampaign(campaignId);

      // Normalize targetUrl - trim and validate, fallback to request host
      let link = '';
      if (campaign.targetUrl && campaign.targetUrl.trim() && campaign.targetUrl.trim().startsWith('http')) {
        link = campaign.targetUrl.trim();
      } else {
        link = `${req.protocol}://${req.get("host")}`;
      }

      const rssXml = generateRSSFeed(items, {
        title: `${campaign.name} - 4.MAN`,
        description: `Published content from campaign: ${campaign.name}`,
        link: link,
        feed_url: `${req.protocol}://${req.get("host")}/api/feeds/campaigns/${campaignId}/rss.xml`,
      });

      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.send(rssXml);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Campaign Sitemap
  app.get("/api/feeds/campaigns/:campaignId/sitemap.xml", async (req, res) => {
    try {
      const campaignId = req.params.campaignId;
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      const items = await storage.getPublishedContentByCampaign(campaignId);
      
      const urls = items
        .filter(item => item.publishedUrl && item.completedAt)
        .map(item => ({
          url: item.publishedUrl,
          lastModified: item.completedAt,
        }));

      const sitemapXml = generateSitemap(urls);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(sitemapXml);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Campaign JSON Feed
  app.get("/api/feeds/campaigns/:campaignId/feed.json", async (req, res) => {
    try {
      const { campaignId } = req.params;
      
      const campaign = await storage.getCampaign(campaignId);
      
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }
      
      const items = await storage.getPublishedContentByCampaign(campaignId);
      
      // Normalize and validate targetUrl
      let homePageUrl = '';
      let canonicalOrigin = '';
      
      if (campaign.targetUrl && campaign.targetUrl.trim() && campaign.targetUrl.trim().startsWith('http')) {
        homePageUrl = campaign.targetUrl.trim();
        try {
          canonicalOrigin = new URL(homePageUrl).origin;
        } catch (e) {
          // Invalid URL, fallback
        }
      }
      
      // If no valid targetUrl, try to derive from first published item
      if (!canonicalOrigin && items.length > 0 && items[0].publishedUrl) {
        try {
          canonicalOrigin = new URL(items[0].publishedUrl).origin;
        } catch (e) {
          // Invalid publishedUrl, fallback
        }
      }
      
      // Final fallback to control panel
      if (!canonicalOrigin) {
        canonicalOrigin = `${req.protocol}://${req.get("host")}`;
      }
      
      // Use normalized targetUrl or canonical origin for home_page_url
      if (!homePageUrl) {
        homePageUrl = canonicalOrigin;
      }
      
      const feedJson = generateJSONFeed(items, {
        title: `${campaign.name} - 4.MAN`,
        description: `Published content from campaign: ${campaign.name}`,
        home_page_url: homePageUrl,
        feed_url: `${req.protocol}://${req.get("host")}/api/feeds/campaigns/${campaignId}/feed.json`,
      });
      
      res.setHeader("Content-Type", "application/feed+json; charset=utf-8");
      res.send(feedJson);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Domain RSS Feed
  app.get("/api/feeds/domains/:domainId/rss.xml", async (req, res) => {
    try {
      const { domainId } = req.params;
      
      const domain = await storage.getDomain(domainId);
      
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      
      const items = await storage.getPublishedContentByDomain(domainId);
      
      // Strict validation - domain must have valid domain field
      if (!domain.domain || !domain.domain.trim()) {
        return res.status(503).json({ 
          message: "Domain configuration incomplete - domain field is empty" 
        });
      }
      
      const domainLink = `https://${domain.domain.trim()}`;
      const feedUrl = `${req.protocol}://${req.get("host")}/api/feeds/domains/${domainId}/rss.xml`;
      
      const rssXml = generateRSSFeed(items, {
        title: `${domain.domain} - 4.MAN`,
        description: `Published content for ${domain.domain}`,
        link: domainLink,
        feed_url: feedUrl,
      });
      
      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.send(rssXml);
    } catch (error: any) {
      console.error('Domain RSS feed error:', error);
      res.status(500).json({ message: error.message });
    }
  });

  // Domain Sitemap
  app.get("/api/feeds/domains/:domainId/sitemap.xml", async (req, res) => {
    try {
      const domainId = req.params.domainId;
      const domain = await storage.getDomain(domainId);
      
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }

      const items = await storage.getPublishedContentByDomain(domainId);
      
      const urls = items
        .filter(item => item.publishedUrl && item.completedAt)
        .map(item => ({
          url: item.publishedUrl,
          lastModified: item.completedAt,
        }));

      const sitemapXml = generateSitemap(urls);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(sitemapXml);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Domain JSON Feed
  app.get("/api/feeds/domains/:domainId/feed.json", async (req, res) => {
    try {
      const domainId = req.params.domainId;
      const domain = await storage.getDomain(domainId);
      
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }

      const items = await storage.getPublishedContentByDomain(domainId);

      // Strict validation - domain must have valid domain field (same as RSS feed)
      if (!domain.domain || !domain.domain.trim()) {
        return res.status(503).json({ 
          message: "Domain configuration incomplete - domain field is empty" 
        });
      }

      // Use domain origin for both home_page_url AND feed_url
      const domainOrigin = `https://${domain.domain.trim()}`;

      const feedJson = generateJSONFeed(items, {
        title: `${domain.domain} - 4.MAN`,
        description: `Published content for domain: ${domain.domain}`,
        home_page_url: domainOrigin,
        feed_url: `${domainOrigin}/feed.json`,
      });

      res.setHeader("Content-Type", "application/feed+json; charset=utf-8");
      res.send(feedJson);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Global RSS Feed
  app.get("/api/feeds/rss.xml", async (req, res) => {
    try {
      const items = await storage.getAllPublishedContent();

      const rssXml = generateRSSFeed(items, {
        title: "4.MAN - All Published Content",
        description: "All published content across all campaigns",
        link: `${req.protocol}://${req.get("host")}`,
        feed_url: `${req.protocol}://${req.get("host")}/api/feeds/rss.xml`,
      });

      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.send(rssXml);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Global Sitemap
  app.get("/api/feeds/sitemap.xml", async (req, res) => {
    try {
      const items = await storage.getAllPublishedContent();
      
      const urls = items
        .filter(item => item.publishedUrl && item.completedAt)
        .map(item => ({
          url: item.publishedUrl,
          lastModified: item.completedAt,
        }));

      const sitemapXml = generateSitemap(urls);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.send(sitemapXml);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Global JSON Feed
  app.get("/api/feeds/feed.json", async (req, res) => {
    try {
      const items = await storage.getAllPublishedContent();
      
      // Global feed uses control panel origin (it's an aggregation)
      const controlPanelOrigin = `${req.protocol}://${req.get("host")}`;

      const feedJson = generateJSONFeed(items, {
        title: "4.MAN - All Published Content",
        description: "All published content across all campaigns and domains",
        home_page_url: controlPanelOrigin,
        feed_url: `${controlPanelOrigin}/api/feeds/feed.json`,
      });

      res.setHeader("Content-Type", "application/feed+json; charset=utf-8");
      res.send(feedJson);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== INTERNAL API (for 4-Minute SEO) =====
  app.post("/api/internal/4mseo/campaigns", async (req, res) => {
    try {
      const { name, targetUrl, contentItems: items } = req.body;
      
      // Create campaign
      const campaign = await storage.createCampaign({
        name,
        targetUrl,
        externalId: req.body.externalId,
        status: "pending",
      });

      // Create content items if provided
      if (items && Array.isArray(items)) {
        for (const item of items) {
          await storage.createContentItem({
            campaignId: campaign.id,
            title: item.title,
            slug: item.slug,
            htmlBody: item.htmlBody,
            tags: item.tags,
            metaJson: item.meta,
          });
        }
      }

      res.status(201).json(campaign);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
