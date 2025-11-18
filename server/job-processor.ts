import { storage } from "./storage";
import { publishContent } from "./publishers";
import { db } from "./db";
import { engines, contentItems, domains, campaigns } from "@shared/schema";
import { eq } from "drizzle-orm";

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000; // 1 second

function calculateBackoffDelay(retryCount: number): number {
  return BASE_DELAY_MS * Math.pow(2, retryCount);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function processPublishJob(jobId: string): Promise<void> {
  console.log(`[JobProcessor] Starting job ${jobId}`);

  // Fetch the job with related content item and engine
  const job = await storage.getPublishJob(jobId);
  if (!job) {
    console.error(`[JobProcessor] Job ${jobId} not found`);
    return;
  }

  // Check if job is already processed
  if (job.status === "success" || job.status === "failed") {
    console.log(`[JobProcessor] Job ${jobId} already processed with status: ${job.status}`);
    return;
  }

  // Fetch related content item
  const contentItem = await storage.getContentItem(job.contentItemId);
  if (!contentItem) {
    console.error(`[JobProcessor] Content item ${job.contentItemId} not found for job ${jobId}`);
    await storage.updatePublishJob(jobId, {
      status: "failed",
      errorMessage: "Content item not found",
      completedAt: new Date(),
    });
    return;
  }

  // Fetch engine
  if (!job.engineId) {
    console.error(`[JobProcessor] No engine assigned to job ${jobId}`);
    await storage.updatePublishJob(jobId, {
      status: "failed",
      errorMessage: "No engine assigned",
      completedAt: new Date(),
    });
    return;
  }

  const engine = await storage.getEngine(job.engineId);
  if (!engine) {
    console.error(`[JobProcessor] Engine ${job.engineId} not found for job ${jobId}`);
    await storage.updatePublishJob(jobId, {
      status: "failed",
      errorMessage: "Engine not found",
      completedAt: new Date(),
    });
    return;
  }

  // Check if engine is active
  if (!engine.isActive) {
    console.error(`[JobProcessor] Engine ${engine.id} is not active`);
    await storage.updatePublishJob(jobId, {
      status: "failed",
      errorMessage: "Engine is not active",
      completedAt: new Date(),
    });
    return;
  }

  // Fetch domain (optional)
  const [domainRecord] = await db
    .select()
    .from(domains)
    .where(eq(domains.engineId, engine.id))
    .limit(1);

  // Update job status to processing
  await storage.updatePublishJob(jobId, {
    status: "processing",
    startedAt: new Date(),
  });

  // Retry loop with exponential backoff
  let lastError: string | undefined;
  let retryCount = job.retryCount || 0;

  while (retryCount <= MAX_RETRIES) {
    try {
      console.log(`[JobProcessor] Attempt ${retryCount + 1}/${MAX_RETRIES + 1} for job ${jobId}`);

      // Update campaign status to running on every attempt (handles retries correctly)
      const campaign = await storage.getCampaign(contentItem.campaignId);
      if (campaign && campaign.status === "pending") {
        console.log(`[JobProcessor] Updating campaign ${contentItem.campaignId} status from pending to running`);
        await storage.updateCampaignStatus(contentItem.campaignId);
      }

      // Call the publisher
      const result = await publishContent(contentItem, engine, domainRecord);

      if (result.success && result.url) {
        // Success!
        console.log(`[JobProcessor] Job ${jobId} succeeded: ${result.url}`);
        
        await storage.updatePublishJob(jobId, {
          status: "success",
          publishedUrl: result.url,
          completedAt: new Date(),
          retryCount,
        });

        // Increment engine posts
        await storage.incrementEnginePosts(engine.id);

        // Check engine health
        await storage.checkEngineHealth(engine.id);

        // Update campaign status
        await storage.updateCampaignStatus(contentItem.campaignId);

        return;
      } else {
        // Publisher returned failure
        lastError = result.error || "Unknown publisher error";
        console.error(`[JobProcessor] Publisher failed for job ${jobId}: ${lastError}`);
      }
    } catch (error: any) {
      lastError = error.message || "Unknown error";
      console.error(`[JobProcessor] Exception in job ${jobId}:`, error);
    }

    // If we haven't succeeded, try again with backoff
    retryCount++;
    
    if (retryCount <= MAX_RETRIES) {
      const delayMs = calculateBackoffDelay(retryCount - 1);
      console.log(`[JobProcessor] Retrying job ${jobId} in ${delayMs}ms (attempt ${retryCount}/${MAX_RETRIES})`);
      
      await storage.updatePublishJob(jobId, { retryCount });
      await sleep(delayMs);
    }
  }

  // All retries exhausted - mark as failed
  console.error(`[JobProcessor] Job ${jobId} failed after ${MAX_RETRIES} retries`);
  
  await storage.updatePublishJob(jobId, {
    status: "failed",
    errorMessage: lastError || "Max retries exceeded",
    completedAt: new Date(),
    retryCount,
  });

  // Increment engine errors
  await storage.incrementEngineErrors(engine.id);

  // Check engine health
  await storage.checkEngineHealth(engine.id);

  // Update campaign status
  await storage.updateCampaignStatus(contentItem.campaignId);
}
