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

  app.post("/api/publish-jobs/:id/process", async (req, res) => {
    try {
      const jobId = req.params.id;
      const job = await storage.getPublishJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      // Start processing in the background
      processPublishJob(jobId).catch((error) => {
        console.error(`[Routes] Error processing job ${jobId}:`, error);
      });

      res.json({ message: "Job processing started", jobId });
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
