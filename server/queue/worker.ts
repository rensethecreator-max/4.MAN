import { Worker, Job } from "bullmq";
import { getQueueConnection, QUEUE_CONFIG, rateLimiter, isQueueEnabled } from "./config";
import { processPublishJob } from "../job-processor";
import { storage } from "../storage";
import type { PublishJobData } from "./publish-queue";

// Worker instance
let worker: Worker<PublishJobData> | null = null;

// Job processor function with Redis-based rate limiting
async function processJob(job: Job<PublishJobData>): Promise<{ success: boolean; message: string }> {
  const { jobId } = job.data;
  
  console.log(`[Worker] Processing job ${jobId} (queue ID: ${job.id})`);
  
  try {
    // Fetch the job from database
    const publishJob = await storage.getPublishJob(jobId);
    
    if (!publishJob) {
      throw new Error(`Job ${jobId} not found in database`);
    }
    
    // Check if already processed
    if (publishJob.status === "success" || publishJob.status === "failed") {
      console.log(`[Worker] Job ${jobId} already processed with status: ${publishJob.status}`);
      return { success: true, message: `Already ${publishJob.status}` };
    }
    
    // Get engine to check rate limits
    if (!publishJob.engineId) {
      throw new Error(`Job ${jobId} has no engine assigned`);
    }
    
    const engine = await storage.getEngine(publishJob.engineId);
    
    if (!engine) {
      throw new Error(`Engine ${publishJob.engineId} not found`);
    }
    
    // Check rate limits (now async with Redis)
    const rateLimitCheck = await rateLimiter.canProcess(
      engine.id,
      engine.rateLimitPerHour,
      engine.maxDailyPosts
    );
    
    if (!rateLimitCheck.allowed) {
      console.log(`[Worker] Rate limit exceeded for engine ${engine.id}: ${rateLimitCheck.reason}`);
      
      // Re-queue the job with delay
      if (rateLimitCheck.delayMs) {
        await job.moveToDelayed(Date.now() + rateLimitCheck.delayMs, job.token!);
        console.log(`[Worker] Job ${jobId} delayed by ${rateLimitCheck.delayMs}ms due to rate limit`);
      }
      
      return { 
        success: false, 
        message: rateLimitCheck.reason || "Rate limit exceeded" 
      };
    }
    
    // Process the job
    await processPublishJob(jobId);
    
    // Increment rate limiter counters (now async with Redis)
    await rateLimiter.increment(engine.id);
    
    console.log(`[Worker] Job ${jobId} processed successfully`);
    
    return { success: true, message: "Job processed successfully" };
  } catch (error: any) {
    console.error(`[Worker] Error processing job ${jobId}:`, error);
    throw error; // BullMQ will handle retries
  }
}

// Start the worker
export async function startWorker(): Promise<Worker<PublishJobData> | null> {
  // Check if queue is enabled first
  const enabled = await isQueueEnabled();
  
  if (!enabled) {
    console.log("[Worker] Queue system disabled - worker not started");
    return null;
  }

  if (worker) {
    console.log("[Worker] Worker already running");
    return worker;
  }
  
  try {
    console.log(`[Worker] Starting worker with concurrency ${QUEUE_CONFIG.CONCURRENCY}`);
    
    worker = new Worker<PublishJobData>(
      QUEUE_CONFIG.QUEUE_NAME,
      processJob,
      {
        connection: getQueueConnection(),
        concurrency: QUEUE_CONFIG.CONCURRENCY,
        limiter: {
          max: 10,
          duration: 1000,
        },
      }
    );
    
    // Worker event listeners - suppress error spam
    worker.on("completed", (job) => {
      console.log(`[Worker] Job ${job.id} completed`);
    });
    
    worker.on("failed", (job, err) => {
      console.error(`[Worker] Job ${job?.id} failed:`, err.message);
    });
    
    // Suppress error event spam
    worker.on("error", () => {});
    
    worker.on("stalled", (jobId) => {
      console.warn(`[Worker] Job ${jobId} stalled`);
    });
    
    console.log("[Worker] Worker started successfully");
    
    return worker;
  } catch (error) {
    console.error("[Worker] Failed to start worker:", error instanceof Error ? error.message : error);
    return null;
  }
}

// Check if worker is running
export function isWorkerRunning(): boolean {
  return worker !== null && !worker.closing;
}

// Stop the worker gracefully
export async function stopWorker(): Promise<void> {
  if (!worker) {
    console.log("[Worker] No worker to stop");
    return;
  }
  
  console.log("[Worker] Stopping worker...");
  
  try {
    await worker.close();
    worker = null;
    console.log("[Worker] Worker stopped successfully");
  } catch (error) {
    console.error("[Worker] Error stopping worker:", error);
    throw error;
  }
}

// Get worker status (async to check queue status)
export async function getWorkerStatus(): Promise<{ running: boolean; enabled: boolean; concurrency: number }> {
  const enabled = await isQueueEnabled();
  return {
    running: worker !== null && !worker.closing,
    enabled,
    concurrency: QUEUE_CONFIG.CONCURRENCY,
  };
}

// Graceful shutdown handler
process.on("SIGTERM", async () => {
  console.log("[Worker] SIGTERM received, shutting down gracefully...");
  await stopWorker();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("[Worker] SIGINT received, shutting down gracefully...");
  await stopWorker();
  process.exit(0);
});
