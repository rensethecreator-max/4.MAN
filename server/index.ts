import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { startWorker, stopWorker } from "./queue/worker";
import { closeRedisConnections } from "./queue/config";
import { closeQueue } from "./queue/publish-queue";
import { indexingQueue } from "./indexing/indexing-queue";
import { storage } from "./storage";
import { startWebhookRetryPoller, stopWebhookRetryPoller } from "./webhookDelivery";

const app = express();

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialize queue worker BEFORE starting server to avoid race conditions
  // This ensures the worker is ready before any job creation requests come in
  try {
    log("[Queue] Initializing queue worker...");
    const worker = await startWorker();
    if (worker) {
      log("[Queue] Worker initialized successfully - ready to process jobs");
    } else {
      log("[Queue] Queue system disabled (Redis not available)");
      log("[Queue] Jobs will be created in DB but not auto-processed");
      log("[Queue] Use /api/publish-jobs/:id/process for manual processing");
    }
  } catch (error) {
    console.error("[Queue] Failed to initialize worker:", error instanceof Error ? error.message : error);
    log("[Queue] Continuing without queue system - jobs will need manual processing");
  }

  // Start webhook retry poller to handle stale retries after server restarts
  try {
    log("[WebhookDelivery] Starting retry poller...");
    startWebhookRetryPoller();
  } catch (error) {
    console.error("[WebhookDelivery] Failed to start retry poller:", error);
  }

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
    log("[Server] Ready to accept requests");
  });

  // Start background indexing queue processor
  // Process queue every 5 minutes if strategy is not immediate
  let queueProcessorInterval: NodeJS.Timeout | null = null;
  
  const startQueueProcessor = () => {
    log("[IndexingQueue] Starting background queue processor...");
    
    queueProcessorInterval = setInterval(async () => {
      try {
        const config = await storage.getIndexingConfig();
        
        if (config.strategy !== 'immediate') {
          log(`[IndexingQueue] Processing batch (strategy: ${config.strategy})`);
          const processed = await indexingQueue.processBatch();
          
          if (processed > 0) {
            log(`[IndexingQueue] Processed ${processed} URLs from queue`);
          }
        }
      } catch (error) {
        console.error('[IndexingQueue] Background processor error:', error);
      }
    }, 5 * 60 * 1000); // Every 5 minutes
    
    log("[IndexingQueue] Background queue processor started (5 minute interval)");
  };

  // Start the processor after a short delay to ensure server is ready
  setTimeout(startQueueProcessor, 5000);

  // Diagnostic Scanner - runs every 5 minutes
  let diagnosticScannerInterval: NodeJS.Timeout | null = null;
  
  const startDiagnosticScanner = () => {
    log("[DiagnosticScanner] Starting automated diagnostic scanner...");
    
    diagnosticScannerInterval = setInterval(async () => {
      try {
        log('[DiagnosticScanner] Running automated scan...');
        const { detectIssues } = await import('./diagnostics/detector');
        const { repair } = await import('./diagnostics/repair');
        
        const issues = await detectIssues();
        log(`[DiagnosticScanner] Detected ${issues.length} issues`);
        
        // Save detected issues
        for (const issue of issues) {
          const existing = await storage.getDiagnosticIssues({
            issueType: issue.issueType,
            status: 'detected',
            engineId: issue.engineId,
          });
          
          // Only create if not already detected
          if (existing.length === 0) {
            const saved = await storage.createDiagnosticIssue({
              ...issue,
              status: 'detected',
              autoRepairAttempted: false,
            });
            
            // Create system alerts for high/critical issues
            if (issue.severity === 'critical' || issue.severity === 'high') {
              await storage.createSystemAlert({
                alertType: issue.issueType,
                severity: issue.severity,
                title: `${issue.severity.toUpperCase()}: ${issue.issueType}`,
                message: issue.description,
                source: 'diagnostics',
                entityType: issue.engineId ? 'engine' : issue.campaignId ? 'campaign' : undefined,
                entityId: issue.engineId ? parseInt(issue.engineId) : issue.campaignId ? parseInt(issue.campaignId) : undefined,
                actionRequired: issue.severity === 'critical',
                acknowledged: false,
              });
            }
            
            // Auto-repair critical issues
            if (issue.severity === 'critical') {
              log(`[DiagnosticScanner] Auto-repairing critical issue ${saved.id}`);
              await repair(issue.issueType, saved.id, issue.engineId, issue.campaignId);
              
              // Mark as auto-repair attempted
              await storage.updateDiagnosticIssue(saved.id, {
                autoRepairAttempted: true,
              });
            }
          }
        }
        
        log('[DiagnosticScanner] Scan complete');
      } catch (error) {
        console.error('[DiagnosticScanner] Error during scan:', error);
      }
    }, 5 * 60 * 1000); // Every 5 minutes
    
    log("[DiagnosticScanner] Started (5 minute interval)");
  };

  // Start diagnostic scanner after a short delay to ensure server is ready
  setTimeout(startDiagnosticScanner, 5000);

  // Documentation Generator - runs daily at 2 AM
  let docGeneratorTimeout: NodeJS.Timeout | null = null;
  let docGeneratorInterval: NodeJS.Timeout | null = null;
  
  const scheduleDocGeneration = () => {
    const now = new Date();
    const nextRun = new Date();
    nextRun.setHours(2, 0, 0, 0);
    
    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }
    
    const msUntilNextRun = nextRun.getTime() - now.getTime();
    
    docGeneratorTimeout = setTimeout(async () => {
      try {
        log('[DocGenerator] Generating daily documentation...');
        // Placeholder for future auto-docs feature
        log('[DocGenerator] Documentation generation complete');
      } catch (error) {
        console.error('[DocGenerator] Error:', error);
      }
      
      // Schedule next run (24 hours)
      docGeneratorInterval = setInterval(async () => {
        try {
          log('[DocGenerator] Generating daily documentation...');
          // Placeholder for future auto-docs feature
          log('[DocGenerator] Documentation generation complete');
        } catch (error) {
          console.error('[DocGenerator] Error:', error);
        }
      }, 24 * 60 * 60 * 1000);
    }, msUntilNextRun);
    
    log(`[DocGenerator] Scheduled for ${nextRun.toLocaleString()}`);
  };

  scheduleDocGeneration();

  // Graceful shutdown
  const shutdown = async () => {
    log("Shutting down gracefully...");
    try {
      // Stop webhook retry poller
      stopWebhookRetryPoller();
      
      // Stop background queue processor
      if (queueProcessorInterval) {
        clearInterval(queueProcessorInterval);
        log("[IndexingQueue] Background queue processor stopped");
      }
      
      // Stop diagnostic scanner
      if (diagnosticScannerInterval) {
        clearInterval(diagnosticScannerInterval);
        log("[DiagnosticScanner] Stopped");
      }
      
      // Stop documentation generator
      if (docGeneratorTimeout) {
        clearTimeout(docGeneratorTimeout);
        log("[DocGenerator] Initial timeout cleared");
      }
      if (docGeneratorInterval) {
        clearInterval(docGeneratorInterval);
        log("[DocGenerator] Interval stopped");
      }
      
      // Stop worker first
      await stopWorker();
      
      // Close queue connections
      await closeQueue();
      
      // Close all Redis connections
      await closeRedisConnections();
      
      // Close HTTP server
      server.close(() => {
        log("Server closed");
        process.exit(0);
      });
      
      // Force exit after 10 seconds if graceful shutdown hangs
      setTimeout(() => {
        console.error("Forced shutdown after timeout");
        process.exit(1);
      }, 10000);
    } catch (error) {
      console.error("Error during shutdown:", error);
      process.exit(1);
    }
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
})();
