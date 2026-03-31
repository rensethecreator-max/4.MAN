import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, indexingStorage } from "./storage";
import { processPublishJob } from "./job-processor";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { requireApiKey, generateApiKey, getKeyPrefix } from "./apiKeyAuth";
import crypto from "crypto";
import { 
  insertEngineSchema, 
  insertDomainSchema, 
  insertCampaignSchema, 
  insertContentItemSchema,
  insertPublishJobSchema,
  insertIndexingSubmissionSchema,
  insertIndexingConfigSchema,
  insertSafetyCheckSchema,
  insertRssPingSchema,
  insertSupportConversationSchema,
  insertSupportMessageSchema,
  insertWebhookConfigSchema,
  insertDistributionTemplateSchema,
  API_KEY_SCOPES,
  type EngineType,
  type RssPingService,
  type WebhookConfig,
  type WebhookDelivery,
  RSS_PING_SERVICES,
} from "@shared/schema";
import { openai, AI_MODEL } from "./support/openai-client";
import { SUPPORT_AGENT_SYSTEM_PROMPT } from "./support/system-prompt";
import { supportTools, executeToolCall } from "./support/tools";
import { 
  enqueueJob, 
  enqueueMultipleJobs, 
  getQueueStats, 
  pauseQueue, 
  resumeQueue 
} from "./queue/publish-queue";
import { isQueueEnabled } from "./queue/config";
import { generateRSSFeed, generateSitemap, generateJSONFeed } from "./feeds/generators";
import { IndexNowClient } from "./indexing/indexnow-client";
import { indexingConfig, validateProvider } from "./indexing/config";
import { indexingQueue } from "./indexing/indexing-queue";
import { validateContent, validateCampaign } from "./safety/content-validator";
import { pingMultipleServices, constructFeedUrl, extractBlogInfo } from "./rss/pinger-client";
import { analyzeCampaign } from "./copilot/analyze";
import { detectIssues } from "./diagnostics/detector";
import { interpretIssue } from "./diagnostics/interpreter";
import { repair } from "./diagnostics/repair";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";
import { toExternalContent, toExternalJob, toExternalCampaignResponse, toExternalContentResponse } from "./dto/external";

// Dedicated request validation schema (not for database insert)
const createApiKeyRequestSchema = z.object({
  name: z.string().trim().min(1, "Name is required and cannot be empty"),
  scope: z.enum(API_KEY_SCOPES).default("full"),
  expiresAt: z.union([
    z.literal("").transform(() => null),
    z.string().trim().datetime({ offset: true }).transform(val => val),
  ]).optional().nullable(),
});

// External API schema for campaign creation (4 Minute SEO Integration)
const createCampaignExternalSchema = z.object({
  name: z.string().trim().min(1, "Campaign name required"),
  externalId: z.string().trim().optional(),
  content: z.array(z.object({
    title: z.string().trim().min(1, "Title required"),
    content: z.string().min(1, "Content required"),
    slug: z.string().trim().optional(),
    language: z.string().max(10).default("en").optional(),
  })).min(1, "At least one content item required").max(100, "Maximum 100 items per request"),
  autoPublish: z.boolean().default(false),
  publishSettings: z.object({
    enginesPerContent: z.number().int().positive().default(1),
    targetEngines: z.array(z.string()).optional(),
  }).optional(),
});

// External API schema for adding content to existing campaign
const addContentExternalSchema = z.object({
  content: z.array(z.object({
    title: z.string().trim().min(1, "Title required"),
    content: z.string().min(1, "Content required"),
    slug: z.string().trim().optional(),
    language: z.string().max(10).default("en").optional(),
  })).min(1, "At least one content item required").max(100, "Maximum 100 items per request"),
  autoPublish: z.boolean().default(false),
  publishSettings: z.object({
    enginesPerContent: z.number().int().positive().default(1),
    targetEngines: z.array(z.string()).optional(),
  }).optional(),
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Seed built-in distribution templates
  await storage.seedBuiltInTemplates();

  // Auth user endpoint
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // ===== API KEY MANAGEMENT =====
  app.get("/api/api-keys", isAuthenticated, async (req, res) => {
    try {
      const keys = await storage.getApiKeys();
      res.json(keys);
    } catch (error) {
      console.error("Error fetching API keys:", error);
      res.status(500).json({ error: "Failed to fetch API keys" });
    }
  });

  app.post("/api/api-keys", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Validate request input only
      const validatedInput = createApiKeyRequestSchema.parse(req.body);

      // Generate server-side fields
      const apiKey = generateApiKey();
      const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex");
      const keyPrefix = getKeyPrefix(apiKey);

      // Create with all required fields
      const newKey = await storage.createApiKey({
        name: validatedInput.name,
        keyHash,
        keyPrefix,
        scope: validatedInput.scope,
        createdBy: userId,
        expiresAt: validatedInput.expiresAt ? new Date(validatedInput.expiresAt) : null,
      });

      // Return the full key ONCE
      res.json({
        ...newKey,
        key: apiKey,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating API key:", error);
      res.status(500).json({ error: "Failed to create API key" });
    }
  });

  app.delete("/api/api-keys/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      await storage.revokeApiKey(req.params.id, userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error revoking API key:", error);
      res.status(500).json({ error: "Failed to revoke API key" });
    }
  });

  // ========================================
  // WEBHOOK ROUTES (Admin Only)
  // ========================================

  // Get all webhooks
  app.get("/api/webhooks", isAuthenticated, async (req, res) => {
    try {
      const webhooks = await storage.getAllWebhooks();
      res.json(webhooks);
    } catch (error) {
      console.error("Error fetching webhooks:", error);
      res.status(500).json({ message: "Failed to fetch webhooks" });
    }
  });

  // Get webhook by ID
  app.get("/api/webhooks/:id", isAuthenticated, async (req, res) => {
    try {
      const webhook = await storage.getWebhookById(req.params.id);
      if (!webhook) {
        return res.status(404).json({ message: "Webhook not found" });
      }
      res.json(webhook);
    } catch (error) {
      console.error("Error fetching webhook:", error);
      res.status(500).json({ message: "Failed to fetch webhook" });
    }
  });

  // Create webhook
  app.post("/api/webhooks", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const validated = insertWebhookConfigSchema.parse({
        ...req.body,
        createdBy: userId,
      });
      
      const webhook = await storage.createWebhook(validated);
      res.status(201).json(webhook);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      console.error("Error creating webhook:", error);
      res.status(500).json({ message: "Failed to create webhook" });
    }
  });

  // Update webhook
  app.patch("/api/webhooks/:id", isAuthenticated, async (req, res) => {
    try {
      const validated = insertWebhookConfigSchema.partial().parse(req.body);
      const updated = await storage.updateWebhook(req.params.id, validated);
      
      if (!updated) {
        return res.status(404).json({ message: "Webhook not found" });
      }
      
      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: fromZodError(error).message });
      }
      console.error("Error updating webhook:", error);
      res.status(500).json({ message: "Failed to update webhook" });
    }
  });

  // Delete webhook
  app.delete("/api/webhooks/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteWebhook(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting webhook:", error);
      res.status(500).json({ message: "Failed to delete webhook" });
    }
  });

  // Get webhook deliveries
  app.get("/api/webhooks/:id/deliveries", isAuthenticated, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const deliveries = await storage.getWebhookDeliveries(req.params.id, limit);
      res.json(deliveries);
    } catch (error) {
      console.error("Error fetching webhook deliveries:", error);
      res.status(500).json({ message: "Failed to fetch deliveries" });
    }
  });

  // Get recent webhook deliveries (all webhooks)
  app.get("/api/webhook-deliveries/recent", isAuthenticated, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const deliveries = await storage.getRecentWebhookDeliveries(limit);
      res.json(deliveries);
    } catch (error) {
      console.error("Error fetching recent deliveries:", error);
      res.status(500).json({ message: "Failed to fetch deliveries" });
    }
  });

  // Manual webhook trigger (test endpoint)
  app.post("/api/webhooks/:id/test", isAuthenticated, async (req: any, res) => {
    try {
      const webhook = await storage.getWebhookById(req.params.id);
      if (!webhook) {
        return res.status(404).json({ message: "Webhook not found" });
      }
      
      const userId = req.user.claims.sub;
      
      // Create test payload
      const testPayload = {
        event: "test.webhook",
        timestamp: new Date().toISOString(),
        data: {
          message: "This is a test webhook delivery",
          triggeredBy: userId,
        },
      };
      
      // Trigger webhook delivery (fire and forget)
      import("./webhookDelivery").then(({ deliverTestWebhook }) => {
        deliverTestWebhook(webhook, testPayload).catch(console.error);
      });
      
      res.json({ message: "Test webhook triggered successfully" });
    } catch (error) {
      console.error("Error triggering test webhook:", error);
      res.status(500).json({ message: "Failed to trigger test webhook" });
    }
  });

  // ===== EXTERNAL API ENDPOINTS (4 Minute SEO Integration) =====
  app.post("/api/external/campaigns", requireApiKey, async (req, res) => {
    try {
      const validated = createCampaignExternalSchema.parse(req.body);
      
      const result = await storage.createCampaignWithContent({
        campaign: {
          name: validated.name,
          externalId: validated.externalId,
        },
        content: validated.content,
        autoPublish: validated.autoPublish,
        enginesPerContent: validated.publishSettings?.enginesPerContent || 1,
        targetEngines: validated.publishSettings?.targetEngines,
      });
      
      const externalResponse = toExternalCampaignResponse(result);
      res.status(201).json(externalResponse);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating external campaign:", error);
      res.status(500).json({ error: "Failed to create campaign" });
    }
  });

  app.post("/api/external/campaigns/:id/content", requireApiKey, async (req, res) => {
    try {
      const campaignId = req.params.id;
      
      const validated = addContentExternalSchema.parse(req.body);
      
      const result = await storage.addContentItemsWithJobs({
        campaignId,
        content: validated.content,
        autoPublish: validated.autoPublish,
        enginesPerContent: validated.publishSettings?.enginesPerContent || 1,
        targetEngines: validated.publishSettings?.targetEngines,
      });
      
      const externalResponse = toExternalContentResponse(result);
      res.json(externalResponse);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      if (error instanceof Error && error.message === "Campaign not found") {
        return res.status(404).json({ error: "Campaign not found" });
      }
      console.error("Error adding content:", error);
      res.status(500).json({ error: "Failed to add content" });
    }
  });

  app.get("/api/external/campaigns/:id/status", requireApiKey, async (req, res) => {
    try {
      const campaignId = req.params.id;
      
      const result = await storage.getCampaignWithStats(campaignId);
      const externalResponse = {
        campaign: result.campaign,
        stats: result.stats,
        recentJobs: result.recentJobs.map(job => toExternalJob(job, job.content, job.engine)),
      };
      res.json(externalResponse);
    } catch (error) {
      if (error instanceof Error && error.message === "Campaign not found") {
        return res.status(404).json({ error: "Campaign not found" });
      }
      console.error("Error getting campaign status:", error);
      res.status(500).json({ error: "Failed to get campaign status" });
    }
  });

  app.get("/api/external/jobs/:id", requireApiKey, async (req, res) => {
    try {
      const jobId = req.params.id;
      
      const result = await storage.getJobWithRelations(jobId);
      if (!result) {
        return res.status(404).json({ error: "Job not found" });
      }
      
      const externalResponse = toExternalJob(result.job, result.content, result.engine);
      res.json(externalResponse);
    } catch (error) {
      console.error("Error getting job:", error);
      res.status(500).json({ error: "Failed to get job" });
    }
  });

  // ===== ENGINES =====
  app.get("/api/engines", isAuthenticated, async (req, res) => {
    try {
      const engines = await storage.getAllEngines();
      res.json(engines);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/engines/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/engines", isAuthenticated, async (req, res) => {
    try {
      const data = insertEngineSchema.parse(req.body);
      const engine = await storage.createEngine(data);
      res.status(201).json(engine);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/engines/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/engines/:id/clone", isAuthenticated, async (req, res) => {
    try {
      const sourceEngine = await storage.getEngine(req.params.id);
      if (!sourceEngine) {
        return res.status(404).json({ message: "Engine not found" });
      }

      const cloneNameSchema = z.object({
        name: z.string().optional(),
      });
      const { name } = cloneNameSchema.parse(req.body);

      const clonedEngine = await storage.createEngine({
        name: name || `${sourceEngine.name} (Copy)`,
        type: sourceEngine.type as EngineType,
        baseUrl: sourceEngine.baseUrl,
        authJson: {},
        rateLimitPerHour: sourceEngine.rateLimitPerHour,
        maxDailyPosts: sourceEngine.maxDailyPosts,
        isActive: sourceEngine.isActive,
      });

      res.status(201).json(clonedEngine);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/engines/bulk-import", isAuthenticated, async (req, res) => {
    try {
      // Validate request body is an array
      const bulkImportSchema = z.array(z.object({
        name: z.string(),
        platform: z.string().optional(),
        type: z.string().optional(),
        status: z.string().optional(),
        isActive: z.boolean().optional(),
        authJson: z.any().optional(),
        hourlyLimit: z.number().optional(),
        rateLimitPerHour: z.number().optional(),
        dailyLimit: z.number().optional(),
        maxDailyPosts: z.number().optional(),
        baseUrl: z.string().optional(),
      }));

      const rawEngines = bulkImportSchema.parse(req.body);

      const validEngines = [];
      const errors: string[] = [];

      // Process each engine
      for (let i = 0; i < rawEngines.length; i++) {
        const raw = rawEngines[i];
        
        try {
          // Transform user-friendly format to database format
          const engineData: any = {
            name: raw.name,
            type: raw.type || raw.platform,
            authJson: raw.authJson,
            baseUrl: raw.baseUrl,
          };

          // Handle status -> isActive transformation
          if (raw.isActive !== undefined) {
            engineData.isActive = raw.isActive;
          } else if (raw.status !== undefined) {
            engineData.isActive = raw.status === "active";
          }

          // Handle rate limits
          if (raw.rateLimitPerHour !== undefined) {
            engineData.rateLimitPerHour = raw.rateLimitPerHour;
          } else if (raw.hourlyLimit !== undefined) {
            engineData.rateLimitPerHour = raw.hourlyLimit;
          }

          if (raw.maxDailyPosts !== undefined) {
            engineData.maxDailyPosts = raw.maxDailyPosts;
          } else if (raw.dailyLimit !== undefined) {
            engineData.maxDailyPosts = raw.dailyLimit;
          }

          // Validate against insertEngineSchema
          const validated = insertEngineSchema.parse(engineData);
          validEngines.push(validated);
        } catch (error: any) {
          errors.push(`Engine ${i + 1} (${raw.name}): ${error.message}`);
        }
      }

      // Create valid engines in a transaction
      let createdEngines: any[] = [];
      if (validEngines.length > 0) {
        try {
          createdEngines = await storage.createEngines(validEngines);
        } catch (error: any) {
          return res.status(500).json({
            created: 0,
            failed: rawEngines.length,
            errors: [`Transaction failed: ${error.message}`, ...errors],
          });
        }
      }

      res.status(createdEngines.length > 0 ? 201 : 400).json({
        created: createdEngines.length,
        failed: errors.length,
        errors: errors,
        engines: createdEngines,
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/engines/bulk-update", isAuthenticated, async (req, res) => {
    try {
      const bulkUpdateSchema = z.object({
        ids: z.array(z.string()),
        updates: z.object({
          isActive: z.boolean().optional(),
        }),
      });

      const { ids, updates } = bulkUpdateSchema.parse(req.body);
      
      if (ids.length === 0) {
        return res.status(400).json({ message: "No engine IDs provided" });
      }

      const updated = await storage.updateEngines(ids, updates);
      res.json({ updated });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/engines/bulk-delete", isAuthenticated, async (req, res) => {
    try {
      const bulkDeleteSchema = z.object({
        ids: z.array(z.string()),
      });

      const { ids } = bulkDeleteSchema.parse(req.body);
      
      if (ids.length === 0) {
        return res.status(400).json({ message: "No engine IDs provided" });
      }

      const deleted = await storage.deleteEngines(ids);
      res.json({ deleted });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== RISK SCORING - ENGINES =====
  app.get("/api/engines/:id/risk-score", isAuthenticated, async (req, res) => {
    try {
      const engine = await storage.getEngine(req.params.id);
      if (!engine) {
        return res.status(404).json({ message: "Engine not found" });
      }
      res.json({ riskScore: engine.riskScore });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/engines/:id/recalculate-risk", isAuthenticated, async (req, res) => {
    try {
      const engine = await storage.getEngine(req.params.id);
      if (!engine) {
        return res.status(404).json({ message: "Engine not found" });
      }

      const score = await storage.calculateEngineRiskScore(req.params.id);
      await storage.updateEngineRiskScore(req.params.id, score);

      res.json({ riskScore: score });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== DOMAINS =====
  app.get("/api/domains", isAuthenticated, async (req, res) => {
    try {
      const domains = await storage.getAllDomains();
      res.json(domains);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/domains/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/domains", isAuthenticated, async (req, res) => {
    try {
      const data = insertDomainSchema.parse(req.body);
      const domain = await storage.createDomain(data);
      res.status(201).json(domain);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/domains/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/domains/bulk-assign", isAuthenticated, async (req, res) => {
    try {
      const bulkAssignSchema = z.object({
        domains: z.array(z.string().min(1)),
        engineId: z.string(),
      });

      const { domains: domainList, engineId } = bulkAssignSchema.parse(req.body);

      const engine = await storage.getEngine(engineId);
      if (!engine) {
        return res.status(404).json({ error: "Engine not found" });
      }

      const results = { created: 0, failed: 0, errors: [] as string[] };

      for (const domainStr of domainList) {
        const trimmedDomain = domainStr.trim();
        
        if (!trimmedDomain) {
          continue;
        }

        try {
          let cleanDomain = trimmedDomain;
          if (cleanDomain.startsWith('http://')) {
            cleanDomain = cleanDomain.substring(7);
          } else if (cleanDomain.startsWith('https://')) {
            cleanDomain = cleanDomain.substring(8);
          }
          cleanDomain = cleanDomain.replace(/\/$/, '');

          await storage.createDomain({
            domain: cleanDomain,
            engineId,
            isActive: true,
          });
          results.created++;
        } catch (error: any) {
          results.failed++;
          results.errors.push(`${trimmedDomain}: ${error.message}`);
        }
      }

      res.status(results.created > 0 ? 201 : 400).json(results);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/domains/bulk-update", isAuthenticated, async (req, res) => {
    try {
      const bulkUpdateSchema = z.object({
        ids: z.array(z.string()),
        updates: z.object({
          isActive: z.boolean().optional(),
          engineId: z.string().optional(),
        }),
      });

      const { ids, updates } = bulkUpdateSchema.parse(req.body);
      
      if (ids.length === 0) {
        return res.status(400).json({ message: "No domain IDs provided" });
      }

      const updated = await storage.updateDomains(ids, updates);
      res.json({ updated });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/domains/bulk-delete", isAuthenticated, async (req, res) => {
    try {
      const bulkDeleteSchema = z.object({
        ids: z.array(z.string()),
      });

      const { ids } = bulkDeleteSchema.parse(req.body);
      
      if (ids.length === 0) {
        return res.status(400).json({ message: "No domain IDs provided" });
      }

      const deleted = await storage.deleteDomains(ids);
      res.json({ deleted });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ===== RISK SCORING - DOMAINS =====
  app.get("/api/domains/:id/risk-score", isAuthenticated, async (req, res) => {
    try {
      const domain = await storage.getDomain(req.params.id);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      res.json({ riskScore: domain.riskScore });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/domains/:id/recalculate-risk", isAuthenticated, async (req, res) => {
    try {
      const domain = await storage.getDomain(req.params.id);
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }

      const score = await storage.calculateDomainRiskScore(req.params.id);
      await storage.updateDomainRiskScore(req.params.id, score);

      res.json({ riskScore: score });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== RISK SCORING - ANALYTICS =====
  app.post("/api/analytics/recalculate-all-risk", isAuthenticated, async (req, res) => {
    try {
      const engines = await storage.getAllEngines();
      const domains = await storage.getAllDomains();

      let enginesUpdated = 0;
      let domainsUpdated = 0;

      for (const engine of engines) {
        const score = await storage.calculateEngineRiskScore(engine.id);
        await storage.updateEngineRiskScore(engine.id, score);
        enginesUpdated++;
      }

      for (const domain of domains) {
        const score = await storage.calculateDomainRiskScore(domain.id);
        await storage.updateDomainRiskScore(domain.id, score);
        domainsUpdated++;
      }

      res.json({ 
        success: true,
        enginesUpdated,
        domainsUpdated,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== CAMPAIGNS =====
  app.get("/api/campaigns", isAuthenticated, async (req, res) => {
    try {
      const campaigns = await storage.getAllCampaigns();
      res.json(campaigns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/campaigns/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/campaigns", isAuthenticated, async (req, res) => {
    try {
      const data = insertCampaignSchema.parse(req.body);
      const campaign = await storage.createCampaign(data);
      res.status(201).json(campaign);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/campaigns/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/campaigns/:id/reindex", isAuthenticated, async (req, res) => {
    try {
      const campaignId = req.params.id;
      
      const campaign = await storage.getCampaign(campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      const jobs = await storage.getSuccessfulPublishJobsForCampaign(campaignId);
      
      // Create array of { job, url } for jobs with valid URLs
      const jobsWithUrls = jobs
        .map((job) => ({ job, url: job.publishedUrl }))
        .filter(item => item.url && item.url.trim() !== '');

      if (jobsWithUrls.length === 0) {
        return res.status(400).json({ error: "No published URLs to reindex" });
      }

      // Check IndexNow configuration
      if (!indexingConfig.apiKey) {
        console.warn('[Reindex] Running in mock mode - no IndexNow API key configured');
      }

      const urls = jobsWithUrls.map(item => item.url as string);
      const client = new IndexNowClient();
      const results = await client.submitUrls(urls, 'indexnow');

      // Check if we got a batched error response
      if (results.length === 1 && !results[0].success && jobsWithUrls.length > 1) {
        console.warn('[Reindex] Received single error for multiple URLs:', results[0]);
        // Treat as failure for all URLs
        const batchError = results[0];
        const submissions = [];
        
        for (const { job, url } of jobsWithUrls) {
          const submission = await indexingStorage.createIndexingSubmission({
            publishJobId: job.id,
            url: url as string,
            service: 'indexnow',
            status: 'failed',
            responseData: batchError.responseData || null,
            errorMessage: batchError.errorMessage || 'Batch submission failed',
          });
          submissions.push(submission);
        }
        
        return res.json({
          success: false,
          urlCount: urls.length,
          submissions,
          error: 'IndexNow batch submission failed',
          message: batchError.errorMessage || 'Unknown error'
        });
      }

      // Validate normal per-URL response
      if (results.length !== jobsWithUrls.length) {
        console.error('[Reindex] Result count mismatch:', {
          expected: jobsWithUrls.length,
          received: results.length
        });
        return res.status(502).json({ 
          error: "Indexing service returned unexpected response",
          message: `Expected ${jobsWithUrls.length} results but received ${results.length}`
        });
      }

      // Now iterate through jobsWithUrls and results together (same length)
      const submissions = [];
      for (let i = 0; i < jobsWithUrls.length; i++) {
        const { job, url } = jobsWithUrls[i];
        const result = results[i];
        
        // Defensive check: Ensure result exists
        if (!result) {
          console.error(`[Reindex] Missing result for index ${i}, URL: ${url}`);
          continue; // Skip this submission
        }
        
        const submission = await indexingStorage.createIndexingSubmission({
          publishJobId: job.id,
          url: url as string,
          service: 'indexnow',
          status: result.success ? 'success' : 'failed',
          responseData: result.responseData || null,
          errorMessage: result.errorMessage || null,
        });
        submissions.push(submission);
      }

      res.json({
        success: true,
        urlCount: urls.length,
        submissions,
      });
    } catch (error: any) {
      console.error('[Reindex] Error:', error);
      res.status(500).json({ 
        error: "Failed to reindex URLs", 
        message: error.message 
      });
    }
  });

  // ===== CONTENT ITEMS =====
  app.get("/api/content-items", isAuthenticated, async (req, res) => {
    try {
      const items = await storage.getAllContentItems();
      res.json(items);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/content-items/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/content-items", isAuthenticated, async (req, res) => {
    try {
      const data = insertContentItemSchema.parse(req.body);
      const item = await storage.createContentItem(data);
      res.status(201).json(item);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/content/:id/reindex", isAuthenticated, async (req, res) => {
    try {
      const contentItemId = req.params.id;
      
      const contentItem = await storage.getContentItem(contentItemId);
      if (!contentItem) {
        return res.status(404).json({ message: "Content item not found" });
      }

      const jobs = await storage.getSuccessfulPublishJobsForContent(contentItemId);
      
      // Create array of { job, url } for jobs with valid URLs
      const jobsWithUrls = jobs
        .map((job) => ({ job, url: job.publishedUrl }))
        .filter(item => item.url && item.url.trim() !== '');

      if (jobsWithUrls.length === 0) {
        return res.status(400).json({ error: "No published URLs to reindex" });
      }

      // Check IndexNow configuration
      if (!indexingConfig.apiKey) {
        console.warn('[Reindex] Running in mock mode - no IndexNow API key configured');
      }

      const urls = jobsWithUrls.map(item => item.url as string);
      const client = new IndexNowClient();
      const results = await client.submitUrls(urls, 'indexnow');

      // Check if we got a batched error response
      if (results.length === 1 && !results[0].success && jobsWithUrls.length > 1) {
        console.warn('[Reindex] Received single error for multiple URLs:', results[0]);
        // Treat as failure for all URLs
        const batchError = results[0];
        const submissions = [];
        
        for (const { job, url } of jobsWithUrls) {
          const submission = await indexingStorage.createIndexingSubmission({
            publishJobId: job.id,
            url: url as string,
            service: 'indexnow',
            status: 'failed',
            responseData: batchError.responseData || null,
            errorMessage: batchError.errorMessage || 'Batch submission failed',
          });
          submissions.push(submission);
        }
        
        return res.json({
          success: false,
          urlCount: urls.length,
          submissions,
          error: 'IndexNow batch submission failed',
          message: batchError.errorMessage || 'Unknown error'
        });
      }

      // Validate normal per-URL response
      if (results.length !== jobsWithUrls.length) {
        console.error('[Reindex] Result count mismatch:', {
          expected: jobsWithUrls.length,
          received: results.length
        });
        return res.status(502).json({ 
          error: "Indexing service returned unexpected response",
          message: `Expected ${jobsWithUrls.length} results but received ${results.length}`
        });
      }

      // Now iterate through jobsWithUrls and results together (same length)
      const submissions = [];
      for (let i = 0; i < jobsWithUrls.length; i++) {
        const { job, url } = jobsWithUrls[i];
        const result = results[i];
        
        // Defensive check: Ensure result exists
        if (!result) {
          console.error(`[Reindex] Missing result for index ${i}, URL: ${url}`);
          continue; // Skip this submission
        }
        
        const submission = await indexingStorage.createIndexingSubmission({
          publishJobId: job.id,
          url: url as string,
          service: 'indexnow',
          status: result.success ? 'success' : 'failed',
          responseData: result.responseData || null,
          errorMessage: result.errorMessage || null,
        });
        submissions.push(submission);
      }

      res.json({
        success: true,
        urlCount: urls.length,
        submissions,
      });
    } catch (error: any) {
      console.error('[Reindex] Error:', error);
      res.status(500).json({ 
        error: "Failed to reindex URLs", 
        message: error.message 
      });
    }
  });

  // ===== SAFETY CHECKS =====
  app.post("/api/content-items/:id/safety-check", isAuthenticated, async (req, res) => {
    try {
      const contentItem = await storage.getContentItem(req.params.id);
      if (!contentItem) {
        return res.status(404).json({ message: "Content item not found" });
      }

      const result = await validateContent(contentItem);
      
      for (const issue of result.issues) {
        await storage.createSafetyCheck({
          contentItemId: contentItem.id,
          campaignId: contentItem.campaignId,
          checkType: issue.type as any,
          severity: issue.severity,
          passed: false,
          details: JSON.stringify({ message: issue.message, ...issue.details }),
        });
      }
      
      if (result.issues.length === 0) {
        await storage.createSafetyCheck({
          contentItemId: contentItem.id,
          campaignId: contentItem.campaignId,
          checkType: 'all_checks',
          severity: 'low',
          passed: true,
          details: JSON.stringify({ message: 'All safety checks passed' }),
        });
      }

      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/content-items/:id/safety-checks", isAuthenticated, async (req, res) => {
    try {
      const checks = await storage.getSafetyChecksForContent(req.params.id);
      res.json(checks);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/campaigns/:id/safety-check", isAuthenticated, async (req, res) => {
    try {
      const campaign = await storage.getCampaign(req.params.id);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      const result = await validateCampaign(req.params.id);
      
      for (const contentResult of result.contentResults) {
        for (const issue of contentResult.result.issues) {
          await storage.createSafetyCheck({
            contentItemId: contentResult.contentId,
            campaignId: req.params.id,
            checkType: issue.type as any,
            severity: issue.severity,
            passed: false,
            details: JSON.stringify({ message: issue.message, ...issue.details }),
          });
        }
        
        if (contentResult.result.issues.length === 0) {
          await storage.createSafetyCheck({
            contentItemId: contentResult.contentId,
            campaignId: req.params.id,
            checkType: 'all_checks',
            severity: 'low',
            passed: true,
            details: JSON.stringify({ message: 'All safety checks passed' }),
          });
        }
      }

      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/safety-checks", isAuthenticated, async (req, res) => {
    try {
      const { severity, checkType, passed, limit } = req.query;
      const checks = await storage.getAllSafetyChecks({
        severity: severity as string | undefined,
        checkType: checkType as string | undefined,
        passed: passed === 'true' ? true : passed === 'false' ? false : undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      res.json(checks);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== PUBLISHING PATTERNS =====
  app.get("/api/engines/:id/patterns", isAuthenticated, async (req, res) => {
    try {
      const patterns = await storage.getPatternsByEngine(req.params.id);
      res.json(patterns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/campaigns/:id/patterns", isAuthenticated, async (req, res) => {
    try {
      const patterns = await storage.getPatternsByCampaign(req.params.id);
      res.json(patterns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/analytics/anomalous-patterns", isAuthenticated, async (req, res) => {
    try {
      const threshold = parseInt(req.query.threshold as string) || 30;
      const patterns = await storage.getAnomalousPatterns(threshold);
      res.json(patterns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/patterns", isAuthenticated, async (req, res) => {
    try {
      const { timeWindow, patternType, limit } = req.query;
      const patterns = await storage.getAllPatterns({
        timeWindow: timeWindow as string | undefined,
        patternType: patternType as string | undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      res.json(patterns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/analytics/analyze-patterns", isAuthenticated, async (req, res) => {
    try {
      const { analyzePublishingPattern, getTimeWindowBoundaries } = await import("./analytics/pattern-analyzer");
      const analysisSchema = z.object({
        engineId: z.string().optional(),
        campaignId: z.string().optional(),
        timeWindow: z.enum(['hourly', 'daily', 'weekly']).default('daily'),
      });

      const { engineId, campaignId, timeWindow } = analysisSchema.parse(req.body);

      if (!engineId && !campaignId) {
        return res.status(400).json({ message: "Either engineId or campaignId is required" });
      }

      const { start, end } = getTimeWindowBoundaries(timeWindow);
      
      let jobs;
      if (engineId) {
        jobs = await storage.getJobsForEngineInTimeWindow(engineId, start, end);
      } else if (campaignId) {
        jobs = await storage.getJobsForCampaignInTimeWindow(campaignId, start, end);
      }

      const analysis = await analyzePublishingPattern(jobs || [], timeWindow);

      // Store the pattern analysis
      const pattern = await storage.createPublishingPattern({
        engineId: engineId || null,
        campaignId: campaignId || null,
        timeWindow,
        patternType: analysis.patternType,
        jobCount: analysis.details.jobCount,
        avgInterval: analysis.details.avgInterval || null,
        anomalyScore: analysis.anomalyScore,
        metadata: analysis.details,
      });

      res.json({
        pattern,
        analysis,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== PUBLISH JOBS =====
  app.get("/api/publish-jobs", isAuthenticated, async (req, res) => {
    try {
      const jobs = await storage.getAllPublishJobs();
      res.json(jobs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/publish-jobs/recent", isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const jobs = await storage.getRecentPublishJobs(limit);
      res.json(jobs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/publish-jobs/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/publish-jobs", isAuthenticated, async (req, res) => {
    try {
      const data = insertPublishJobSchema.parse(req.body);
      const job = await storage.createPublishJob(data);
      res.status(201).json(job);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/publish-jobs/:id", isAuthenticated, async (req, res) => {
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
  app.post("/api/publish-jobs/:id/enqueue", isAuthenticated, async (req, res) => {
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
  app.post("/api/publish-jobs/:id/process", isAuthenticated, async (req, res) => {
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

  // ===== RSS PINGS =====
  // Manually trigger RSS ping for a successful publish job
  app.post("/api/publish-jobs/:id/ping-rss", isAuthenticated, async (req, res) => {
    try {
      const jobId = req.params.id;
      const job = await storage.getPublishJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      if (!job.publishedUrl) {
        return res.status(400).json({ message: "Job has no published URL" });
      }

      if (job.status !== "success") {
        return res.status(400).json({ message: "Job must be successful to ping RSS" });
      }

      // Parse request body for optional services and feed URL pattern
      const pingSchema = z.object({
        services: z.array(z.enum(['pingomatic', 'google', 'bing', 'feedburner'] as const)).optional(),
        feedUrlPattern: z.string().optional(),
      });
      
      const { services, feedUrlPattern } = pingSchema.parse(req.body || {});

      // Use provided services or default to all
      const servicesToPing = services || ['pingomatic', 'google', 'bing'] as RssPingService[];

      // Construct feed URL
      const feedUrl = constructFeedUrl(job.publishedUrl, feedUrlPattern);
      const { blogName, blogUrl } = extractBlogInfo(job.publishedUrl);

      // Ping all services in parallel
      const results = await pingMultipleServices(servicesToPing, feedUrl, blogName, blogUrl);

      // Store results in database
      const storedPings = await Promise.all(
        results.map(result =>
          storage.createRssPing({
            publishJobId: jobId,
            service: result.service as RssPingService,
            feedUrl,
            status: result.success ? 'success' : 'failed',
            responseData: result.responseData || null,
            errorMessage: result.errorMessage || null,
          })
        )
      );

      res.json({ 
        message: `Pinged ${results.length} RSS services`,
        results: storedPings,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get RSS ping history for a specific job
  app.get("/api/publish-jobs/:id/rss-pings", isAuthenticated, async (req, res) => {
    try {
      const pings = await storage.getRssPingsForJob(req.params.id);
      res.json(pings);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get all RSS pings with optional filters
  app.get("/api/rss-pings", isAuthenticated, async (req, res) => {
    try {
      const { service, status, limit } = req.query;
      const pings = await storage.getAllRssPings({
        service: service as string | undefined,
        status: status as string | undefined,
        limit: limit ? parseInt(limit as string) : undefined,
      });
      res.json(pings);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== QUEUE MANAGEMENT =====
  // Publish all content items in a campaign
  app.post("/api/campaigns/:id/publish", isAuthenticated, async (req, res) => {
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
  app.get("/api/queue/stats", isAuthenticated, async (req, res) => {
    try {
      const stats = await getQueueStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Pause queue
  app.post("/api/queue/pause", isAuthenticated, async (req, res) => {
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
  app.post("/api/queue/resume", isAuthenticated, async (req, res) => {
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
  app.get("/api/stats", isAuthenticated, async (req, res) => {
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

  // ===== INDEXING =====
  
  // Manual indexing - single URL
  app.post("/api/indexing/submit", isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        url: z.string().url(),
        service: z.enum(['bing', 'yandex']).optional().default(indexingConfig.defaultProvider),
      });
      
      const { url, service } = schema.parse(req.body);

      // Validate provider configuration
      try {
        validateProvider(service);
      } catch (error: any) {
        return res.status(400).json({ message: error.message });
      }

      // Find publish job by URL using efficient targeted query
      const publishJob = await storage.getPublishJobByUrl(url);

      if (!publishJob) {
        return res.status(404).json({ 
          message: "URL not found in system. Only URLs published through 4.MAN can be indexed." 
        });
      }

      // Validate submission data against schema
      const submissionData = insertIndexingSubmissionSchema.parse({
        publishJobId: publishJob.id,
        url,
        service,
        status: 'pending',
      });

      // Create submission record
      const submission = await indexingStorage.createIndexingSubmission(submissionData);

      // Fire-and-forget: Submit to IndexNow in background
      (async () => {
        try {
          const indexNowClient = new IndexNowClient();
          const result = await indexNowClient.submitUrl(url, service);
          
          // Update submission status
          await indexingStorage.updateIndexingSubmission(submission.id, {
            status: result.success ? 'success' : 'failed',
            responseData: result.responseData,
            errorMessage: result.errorMessage,
          });
        } catch (error: any) {
          console.error(`[Indexing] Error submitting URL ${url}:`, error);
          await indexingStorage.updateIndexingSubmission(submission.id, {
            status: 'failed',
            errorMessage: error.message,
          });
        }
      })();

      res.status(201).json({ success: true, submission });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Manual indexing - bulk URLs
  app.post("/api/indexing/bulk-submit", isAuthenticated, async (req, res) => {
    try {
      const schema = z.object({
        urls: z.array(z.string().url()).min(1),
        service: z.enum(['bing', 'yandex']).optional().default(indexingConfig.defaultProvider),
      });
      
      const { urls, service } = schema.parse(req.body);

      // Validate provider configuration
      try {
        validateProvider(service);
      } catch (error: any) {
        return res.status(400).json({ message: error.message });
      }

      // Find publish jobs for all URLs using efficient targeted queries
      const submissions = [];
      const notFoundUrls = [];

      for (const url of urls) {
        const publishJob = await storage.getPublishJobByUrl(url);
        
        if (!publishJob) {
          notFoundUrls.push(url);
          continue;
        }

        // Validate submission data against schema
        const submissionData = insertIndexingSubmissionSchema.parse({
          publishJobId: publishJob.id,
          url,
          service,
          status: 'pending',
        });

        // Create submission record
        const submission = await indexingStorage.createIndexingSubmission(submissionData);
        
        submissions.push(submission);
      }

      // Fire-and-forget: Submit all URLs to IndexNow in background
      if (submissions.length > 0) {
        (async () => {
          try {
            const indexNowClient = new IndexNowClient();
            const validUrls = submissions.map(s => s.url);
            const results = await indexNowClient.submitUrls(validUrls, service);
            
            // Update each submission status
            for (let i = 0; i < submissions.length; i++) {
              const submission = submissions[i];
              const result = results[i];
              
              await indexingStorage.updateIndexingSubmission(submission.id, {
                status: result.success ? 'success' : 'failed',
                responseData: result.responseData,
                errorMessage: result.errorMessage,
              });
            }
          } catch (error: any) {
            console.error('[Indexing] Error submitting bulk URLs:', error);
            for (const submission of submissions) {
              await indexingStorage.updateIndexingSubmission(submission.id, {
                status: 'failed',
                errorMessage: error.message,
              });
            }
          }
        })();
      }

      const response: any = { 
        success: true, 
        submissions,
        count: submissions.length,
      };

      if (notFoundUrls.length > 0) {
        response.notFound = notFoundUrls;
        response.message = `${notFoundUrls.length} URL(s) not found in system`;
      }

      res.status(201).json(response);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Campaign bulk indexing
  app.post("/api/campaigns/:id/index", isAuthenticated, async (req, res) => {
    try {
      const campaignId = req.params.id;
      const schema = z.object({
        service: z.enum(['bing', 'yandex']).optional().default(indexingConfig.defaultProvider),
      });
      
      const { service } = schema.parse(req.body);

      // Validate provider configuration
      try {
        validateProvider(service);
      } catch (error: any) {
        return res.status(400).json({ message: error.message });
      }

      const campaign = await storage.getCampaign(campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      // Get all published URLs from this campaign
      const publishedContent = await storage.getPublishedContentByCampaign(campaignId);
      
      if (publishedContent.length === 0) {
        return res.status(400).json({ 
          message: "No published URLs found in this campaign" 
        });
      }

      // Get publish jobs for these URLs using efficient targeted queries
      const submissions = [];
      for (const content of publishedContent) {
        if (!content.publishedUrl) continue;
        
        const job = await storage.getPublishJobByUrl(content.publishedUrl);
        if (!job || job.status !== 'success') continue;

        // Validate submission data against schema
        const submissionData = insertIndexingSubmissionSchema.parse({
          publishJobId: job.id,
          url: job.publishedUrl,
          service,
          status: 'pending',
        });

        // Create submission record
        const submission = await indexingStorage.createIndexingSubmission(submissionData);
        submissions.push(submission);
      }

      // Fire-and-forget: Submit all URLs to IndexNow in background
      if (submissions.length > 0) {
        (async () => {
          try {
            const indexNowClient = new IndexNowClient();
            const urls = submissions.map(s => s.url);
            const results = await indexNowClient.submitUrls(urls, service);
            
            // Update each submission status
            for (let i = 0; i < submissions.length; i++) {
              const submission = submissions[i];
              const result = results[i];
              
              await indexingStorage.updateIndexingSubmission(submission.id, {
                status: result.success ? 'success' : 'failed',
                responseData: result.responseData,
                errorMessage: result.errorMessage,
              });
            }
          } catch (error: any) {
            console.error(`[Indexing] Error submitting campaign ${campaignId} URLs:`, error);
            for (const submission of submissions) {
              await indexingStorage.updateIndexingSubmission(submission.id, {
                status: 'failed',
                errorMessage: error.message,
              });
            }
          }
        })();
      }

      res.json({ 
        success: true, 
        count: submissions.length, 
        submissions 
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get all indexing submissions with optional filters
  app.get("/api/indexing/submissions", isAuthenticated, async (req, res) => {
    try {
      const filters: any = {};
      
      if (req.query.status) {
        filters.status = req.query.status as string;
      }
      if (req.query.service) {
        filters.service = req.query.service as string;
      }
      if (req.query.url) {
        filters.url = req.query.url as string;
      }
      if (req.query.limit) {
        filters.limit = parseInt(req.query.limit as string);
      }
      if (req.query.offset) {
        filters.offset = parseInt(req.query.offset as string);
      }

      const submissions = await indexingStorage.getAllIndexingSubmissions(filters);
      res.json(submissions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get single indexing submission by ID
  app.get("/api/indexing/submissions/:id", isAuthenticated, async (req, res) => {
    try {
      const submission = await indexingStorage.getIndexingSubmission(req.params.id);
      
      if (!submission) {
        return res.status(404).json({ message: "Indexing submission not found" });
      }

      res.json(submission);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get indexing statistics
  app.get("/api/indexing/stats", isAuthenticated, async (req, res) => {
    try {
      const stats = await indexingStorage.getIndexingStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get indexing configuration
  app.get("/api/indexing/config", isAuthenticated, async (req, res) => {
    try {
      const config = await storage.getIndexingConfig();
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Update indexing configuration
  app.put("/api/indexing/config", isAuthenticated, async (req, res) => {
    try {
      const data = insertIndexingConfigSchema.partial().parse(req.body);
      const config = await storage.updateIndexingConfig(data);
      res.json(config);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Get indexing queue status
  app.get("/api/indexing/queue-status", isAuthenticated, async (req, res) => {
    try {
      const stats = await indexingQueue.getQueueStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Manually trigger queue processing
  app.post("/api/indexing/process-queue", isAuthenticated, async (req, res) => {
    try {
      const result = await indexingQueue.processAllWithDelay();
      res.json({
        message: "Queue processing completed",
        ...result,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Clear indexing queue (admin function)
  app.delete("/api/indexing/queue", isAuthenticated, async (req, res) => {
    try {
      const count = await indexingQueue.clearQueue();
      res.json({
        message: "Queue cleared",
        clearedCount: count,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== ANALYTICS =====
  app.get("/api/analytics/fleet-health", isAuthenticated, async (req, res) => {
    try {
      const metrics = await storage.getFleetHealthMetrics();
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ===== SUPPORT CHAT API =====
  // Create a new support conversation
  app.post("/api/support/conversations", isAuthenticated, async (req, res) => {
    try {
      const sessionId = crypto.randomUUID();
      const conversation = await storage.createSupportConversation({
        sessionId,
        status: "active",
        priority: "normal",
        escalated: false,
      });
      res.json(conversation);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get conversation messages
  app.get("/api/support/conversations/:id/messages", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const messages = await storage.getConversationMessages(parseInt(id));
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Send a message to the AI Support Agent
  app.post("/api/support/conversations/:id/messages", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { content } = req.body;

      if (!content || typeof content !== 'string') {
        return res.status(400).json({ message: "Message content is required" });
      }

      // Save user message
      await storage.createSupportMessage({
        conversationId: parseInt(id),
        role: "user",
        content,
      });

      // Get conversation history
      const messages = await storage.getConversationMessages(parseInt(id));

      // Call OpenAI
      const response = await openai.chat.completions.create({
        model: AI_MODEL,
        messages: [
          { role: "system", content: SUPPORT_AGENT_SYSTEM_PROMPT },
          ...messages.map(m => ({ 
            role: m.role as "user" | "assistant" | "system", 
            content: m.content 
          })),
        ],
        tools: supportTools,
      });

      const choice = response.choices[0];
      
      // Handle tool calls if present
      if (choice.message.tool_calls) {
        const toolResults: any[] = [];
        
        for (const toolCall of choice.message.tool_calls) {
          if (toolCall.type === 'function') {
            const result = await executeToolCall(
              toolCall.function.name,
              JSON.parse(toolCall.function.arguments)
            );
            toolResults.push(result);
          }
        }

        // Save assistant message with tool calls
        await storage.createSupportMessage({
          conversationId: parseInt(id),
          role: "assistant",
          content: choice.message.content || "",
          toolCalls: choice.message.tool_calls as any,
          toolResults: toolResults as any,
        });

        // Continue conversation with tool results
        const finalResponse = await openai.chat.completions.create({
          model: AI_MODEL,
          messages: [
            { role: "system", content: SUPPORT_AGENT_SYSTEM_PROMPT },
            ...messages.map(m => ({ 
              role: m.role as "user" | "assistant" | "system", 
              content: m.content 
            })),
            choice.message as any,
            ...choice.message.tool_calls
              .filter(tc => tc.type === 'function')
              .map((tc, i) => ({
                role: "tool" as const,
                tool_call_id: tc.id,
                content: JSON.stringify(toolResults[i]),
              })),
          ],
        });

        const finalMessage = await storage.createSupportMessage({
          conversationId: parseInt(id),
          role: "assistant",
          content: finalResponse.choices[0].message.content || "",
        });

        res.json(finalMessage);
      } else {
        // No tool calls, just save assistant response
        const assistantMessage = await storage.createSupportMessage({
          conversationId: parseInt(id),
          role: "assistant",
          content: choice.message.content || "",
        });

        res.json(assistantMessage);
      }
    } catch (error: any) {
      console.error("Support chat error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // ===== COPILOT API =====
  app.get("/api/copilot/campaigns/:id/analyze", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      const cached = await storage.getLatestCopilotAnalysis(id);
      if (cached && cached.createdAt && cached.createdAt > new Date(Date.now() - 60 * 60 * 1000)) {
        res.json(cached);
        return;
      }

      const analysis = await analyzeCampaign(id);
      res.json(analysis);
    } catch (error: any) {
      console.error("Copilot analyze error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/copilot/campaigns/:id/history", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const analyses = await storage.getCopilotAnalysesForCampaign(id);
      res.json(analyses);
    } catch (error: any) {
      console.error("Copilot history error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // ===== DIAGNOSTICS API =====
  app.get("/api/diagnostics/scan", isAuthenticated, async (req, res) => {
    try {
      const issues = await detectIssues();
      
      for (const issue of issues) {
        const existing = await storage.getDiagnosticIssues({
          issueType: issue.issueType,
          status: 'detected',
          engineId: issue.engineId,
        });
        
        if (existing.length === 0) {
          await storage.createDiagnosticIssue({
            issueType: issue.issueType,
            severity: issue.severity,
            status: 'detected',
            engineId: issue.engineId,
            campaignId: issue.campaignId,
            jobId: issue.jobId,
            description: issue.description,
            logSnippet: issue.logSnippet,
            autoRepairAttempted: false,
          });
        }
      }
      
      res.json({ detected: issues.length, issues });
    } catch (error: any) {
      console.error("Diagnostics scan error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/diagnostics/issues/:id/repair", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const issue = await storage.getDiagnosticIssue(parseInt(id));
      
      if (!issue) {
        return res.status(404).json({ error: 'Issue not found' });
      }

      await storage.updateDiagnosticIssue(parseInt(id), { 
        status: 'repairing',
        autoRepairAttempted: true,
      });

      try {
        const actions = await repair(
          issue.issueType, 
          issue.id, 
          issue.engineId || undefined, 
          issue.campaignId || undefined
        );
        
        await storage.updateDiagnosticIssue(parseInt(id), { 
          status: 'resolved',
          resolvedAt: new Date(),
        });

        res.json({ success: true, actions });
      } catch (repairError: any) {
        await storage.updateDiagnosticIssue(parseInt(id), { status: 'failed' });
        throw repairError;
      }
    } catch (error: any) {
      console.error("Diagnostics repair error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/diagnostics/issues", isAuthenticated, async (req, res) => {
    try {
      const { severity, status } = req.query;
      const issues = await storage.getDiagnosticIssues({
        severity: severity as string,
        status: status as string,
      });
      res.json(issues);
    } catch (error: any) {
      console.error("Diagnostics issues error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/diagnostics/issues/:id", isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const issue = await storage.getDiagnosticIssue(parseInt(id));
      
      if (!issue) {
        return res.status(404).json({ error: 'Issue not found' });
      }

      const actions = await storage.getRepairActionsForIssue(parseInt(id));
      const interpretation = interpretIssue(issue.issueType);

      res.json({ 
        issue,
        interpretation,
        actions,
      });
    } catch (error: any) {
      console.error("Diagnostics issue detail error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/diagnostics/repairs", isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const repairs = await storage.getRecentRepairActions(limit);
      res.json(repairs);
    } catch (error: any) {
      console.error("Diagnostics repairs error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // ============ Distribution Templates ============

  app.get("/api/distribution-templates", async (req, res) => {
    try {
      const templates = await storage.getAllDistributionTemplates();
      res.json(templates);
    } catch (error: any) {
      console.error("Get distribution templates error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/distribution-templates/:id", async (req, res) => {
    try {
      const template = await storage.getDistributionTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      res.json(template);
    } catch (error: any) {
      console.error("Get distribution template error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/distribution-templates", isAuthenticated, async (req, res) => {
    try {
      const parsed = insertDistributionTemplateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromZodError(parsed.error).message });
      }
      const template = await storage.createDistributionTemplate(parsed.data);
      res.status(201).json(template);
    } catch (error: any) {
      console.error("Create distribution template error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/distribution-templates/:id", isAuthenticated, async (req, res) => {
    try {
      const existing = await storage.getDistributionTemplate(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: "Template not found" });
      }
      if (existing.isBuiltIn) {
        return res.status(403).json({ message: "Cannot modify built-in templates" });
      }
      const parsed = insertDistributionTemplateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: fromZodError(parsed.error).message });
      }
      const updated = await storage.updateDistributionTemplate(req.params.id, parsed.data);
      res.json(updated);
    } catch (error: any) {
      console.error("Update distribution template error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/distribution-templates/:id", isAuthenticated, async (req, res) => {
    try {
      const existing = await storage.getDistributionTemplate(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: "Template not found" });
      }
      if (existing.isBuiltIn) {
        return res.status(403).json({ message: "Cannot delete built-in templates" });
      }
      await storage.deleteDistributionTemplate(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      console.error("Delete distribution template error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
