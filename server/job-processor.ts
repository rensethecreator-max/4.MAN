import { storage, indexingStorage } from "./storage";
import { publishContent } from "./publishers";
import { db } from "./db";
import { engines, contentItems, domains, campaigns } from "@shared/schema";
import { eq } from "drizzle-orm";
import { IndexNowClient } from "./indexing/indexnow-client";
import { indexingConfig, type IndexingProvider } from "./indexing/config";
import { indexingQueue } from "./indexing/indexing-queue";
import { pingMultipleServices, constructFeedUrl, extractBlogInfo } from "./rss/pinger-client";
import type { RssPingService } from "@shared/schema";
import { triggerJobWebhook } from "./webhookDelivery";

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000; // 1 second

function calculateBackoffDelay(retryCount: number): number {
  return BASE_DELAY_MS * Math.pow(2, retryCount);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Normalizes and validates a published URL to ensure it's always a valid absolute URL.
 * Uses sentinel-origin parsing strategy to deterministically classify URLs.
 * Returns null if normalization/validation fails - relative or malformed URLs are never returned.
 */
function normalizePublishedUrl(url: string | null | undefined, domainRecord?: any): string | null {
  if (!url || !url.trim()) {
    return null;
  }

  const trimmedUrl = url.trim();
  const SENTINEL_ORIGIN = 'https://placeholder.local';

  // Step 0: Detect explicitly relative paths (tilde, dot-segment)
  // These should skip sentinel detection and go straight to base resolution
  const isExplicitlyRelative = trimmedUrl.startsWith('~/') || 
                                trimmedUrl.startsWith('./') || 
                                trimmedUrl.startsWith('../') ||
                                trimmedUrl.startsWith('/') ||
                                trimmedUrl.startsWith('?') ||
                                trimmedUrl.startsWith('#');

  if (!isExplicitlyRelative) {
    // Step 1: Try parsing as absolute URL
    try {
      const parsed = new URL(trimmedUrl);
      // Valid absolute URL - ensure it's http or https
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
      // Other protocols (ftp:, file:, etc.) not supported
      console.warn(`[JobProcessor] Unsupported protocol in URL: ${trimmedUrl}`);
      return null;
    } catch (e) {
      // Not a valid absolute URL - continue to sentinel parsing
    }

    // Step 2: Parse with sentinel origin to detect bare hostnames vs relative paths
    let sentinelParsed: URL;
    try {
      sentinelParsed = new URL(trimmedUrl, SENTINEL_ORIGIN);
    } catch (e) {
      // Failed to parse even with sentinel - invalid URL
      console.warn(`[JobProcessor] Invalid URL format: ${trimmedUrl}`);
      return null;
    }

    // Step 3: Check if origin differs from sentinel
    if (sentinelParsed.origin !== SENTINEL_ORIGIN) {
      // URL contained its own host (e.g., "example.com/post" or "//cdn.site/file")
      // Force https:// and return
      try {
        const withHttps = new URL(sentinelParsed.href);
        withHttps.protocol = 'https:';
        return withHttps.href;
      } catch (e) {
        console.warn(`[JobProcessor] Cannot normalize bare hostname: ${trimmedUrl}`);
        return null;
      }
    }
  }

  // Step 4: Origin matches sentinel - truly relative URL
  // Need domain base to resolve
  if (!domainRecord || !domainRecord.domain || !domainRecord.domain.trim()) {
    console.warn(`[JobProcessor] Cannot normalize relative URL without domain: ${trimmedUrl}`);
    return null;
  }

  // Prepare domain base
  const domainStr = domainRecord.domain.trim();
  let domainBase = domainStr;
  
  // Ensure domain has protocol
  if (!domainStr.startsWith('http://') && !domainStr.startsWith('https://')) {
    domainBase = `https://${domainStr}`;
  }

  // Validate domain base
  try {
    new URL(domainBase);
  } catch (e) {
    console.warn(`[JobProcessor] Invalid domain in record: ${domainStr}`);
    return null;
  }

  // Resolve relative URL against domain base
  try {
    const resolved = new URL(trimmedUrl, domainBase);
    return resolved.href;
  } catch (e) {
    console.warn(`[JobProcessor] Cannot resolve URL: ${trimmedUrl} with base: ${domainBase}`);
    return null;
  }
}

/**
 * Submit a URL to IndexNow for search engine indexing.
 * Non-blocking helper function that updates the indexing submission record with the result.
 */
async function submitToIndexNow(url: string, submissionId: string, service: IndexingProvider): Promise<void> {
  try {
    const client = new IndexNowClient();
    const result = await client.submitUrl(url, service);
    
    // Update submission record with result (using the ID passed directly)
    if (result.success) {
      await indexingStorage.updateIndexingSubmission(submissionId, {
        status: 'success',
        responseData: result.responseData,
        errorMessage: undefined,
      });
      console.log(`[JobProcessor] IndexNow result for ${url}: SUCCESS`);
    } else {
      await indexingStorage.updateIndexingSubmission(submissionId, {
        status: 'failed',
        responseData: result.responseData,
        errorMessage: result.errorMessage,
      });
      console.log(`[JobProcessor] IndexNow result for ${url}: FAILED - ${result.errorMessage}`);
    }
  } catch (error: any) {
    // Update submission to failed status before logging
    try {
      await indexingStorage.updateIndexingSubmission(submissionId, {
        status: 'failed',
        responseData: undefined,
        errorMessage: `Exception: ${error.message || 'Unknown error'}`,
      });
    } catch (updateError: any) {
      console.error(`[JobProcessor] Failed to update submission ${submissionId} after exception:`, updateError);
    }
    console.error(`[JobProcessor] IndexNow submission exception for ${url}:`, error);
  }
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
        // Normalize the published URL to ensure it's absolute
        const normalizedUrl = normalizePublishedUrl(result.url, domainRecord);
        
        // Check if normalization succeeded
        if (!normalizedUrl) {
          // Normalization failed - treat as publisher error
          lastError = `Publisher returned non-absolute URL that could not be normalized: ${result.url}`;
          console.error(`[JobProcessor] ${lastError}`);
        } else {
          // Success with valid absolute URL!
          console.log(`[JobProcessor] Job ${jobId} succeeded: ${result.url}${normalizedUrl !== result.url ? ` (normalized to ${normalizedUrl})` : ''}`);
          
          await storage.updatePublishJob(jobId, {
            status: "success",
            publishedUrl: normalizedUrl,
            completedAt: new Date(),
            retryCount,
          });

          // Increment engine posts
          await storage.incrementEnginePosts(engine.id);

          // Check engine health
          await storage.checkEngineHealth(engine.id);

          // Update campaign status
          await storage.updateCampaignStatus(contentItem.campaignId);

          // Trigger webhook for job completion (fire-and-forget)
          const updatedJob = await storage.getPublishJob(jobId);
          if (updatedJob) {
            triggerJobWebhook(updatedJob, 'job.completed').catch(err => {
              console.error(`[JobProcessor] Failed to trigger webhook for job ${jobId}:`, err);
            });
          }

          // Auto-update risk scores (fire-and-forget to avoid blocking job completion)
          storage.calculateEngineRiskScore(engine.id)
            .then(score => storage.updateEngineRiskScore(engine.id, score))
            .catch(err => console.error(`[JobProcessor] Failed to update engine risk score:`, err));
          
          if (job.domainId) {
            storage.calculateDomainRiskScore(job.domainId)
              .then(score => storage.updateDomainRiskScore(job.domainId!, score))
              .catch(err => console.error(`[JobProcessor] Failed to update domain risk score:`, err));
          }

          // Auto-submit to IndexNow if enabled and publishedUrl exists (completely fire-and-forget)
          const autoIndexingEnabled = process.env.AUTO_INDEXING_ENABLED !== 'false';
          
          if (indexingConfig.enabled && autoIndexingEnabled && normalizedUrl) {
            // Get indexing strategy configuration (fire-and-forget)
            storage.getIndexingConfig()
              .then(async (config) => {
                if (config.strategy === 'immediate') {
                  // Immediate indexing - submit now (original behavior)
                  console.log(`[JobProcessor] Auto-indexing (immediate) - submitting ${normalizedUrl} to IndexNow`);
                  
                  // Create submission and submit to IndexNow asynchronously
                  indexingStorage.createIndexingSubmission({
                    publishJobId: jobId,
                    url: normalizedUrl,
                    service: indexingConfig.defaultProvider,
                    status: 'pending',
                  })
                  .then(submission => {
                    // Submit to IndexNow API (non-blocking)
                    submitToIndexNow(normalizedUrl, submission.id, indexingConfig.defaultProvider).catch(err => {
                      console.error(`[JobProcessor] IndexNow submission failed for ${normalizedUrl}:`, err);
                    });
                  })
                  .catch(error => {
                    console.error(`[JobProcessor] Failed to create indexing submission for ${normalizedUrl}:`, error);
                  });
                } else {
                  // Staggered or batched - add to queue
                  console.log(`[JobProcessor] Auto-indexing (${config.strategy}) - adding ${normalizedUrl} to queue`);
                  
                  await indexingQueue.addUrls([normalizedUrl], [jobId]);
                  console.log(`[JobProcessor] Added ${normalizedUrl} to indexing queue`);
                }
              })
              .catch(error => {
                console.error(`[JobProcessor] Failed to get indexing config, skipping auto-indexing:`, error);
              });
          } else if (!autoIndexingEnabled) {
            console.log(`[JobProcessor] Auto-indexing disabled - skipping IndexNow submission for ${normalizedUrl}`);
          }

          // Auto-ping RSS aggregators if enabled (completely fire-and-forget)
          const autoPingEnabled = process.env.AUTO_RSS_PING_ENABLED !== 'false';
          
          if (autoPingEnabled && normalizedUrl) {
            console.log(`[JobProcessor] Auto-ping enabled - pinging RSS aggregators for ${normalizedUrl}`);
            
            // Check engine authJson for RSS configuration
            let servicesToPing: RssPingService[] = ['pingomatic', 'google', 'bing'];
            let feedUrlPattern: string | undefined;
            
            if (engine.authJson && typeof engine.authJson === 'object' && 'rss' in engine.authJson) {
              const rssConfig = (engine.authJson as any).rss;
              if (rssConfig.autoPing === false) {
                console.log(`[JobProcessor] Auto-ping disabled for engine ${engine.id} - skipping RSS ping`);
                return; // Exit early, don't ping
              }
              if (Array.isArray(rssConfig.services)) {
                servicesToPing = rssConfig.services;
              }
              if (typeof rssConfig.feedUrlPattern === 'string') {
                feedUrlPattern = rssConfig.feedUrlPattern;
              }
            }
            
            // Construct feed URL and blog info
            const feedUrl = constructFeedUrl(normalizedUrl, feedUrlPattern);
            const { blogName, blogUrl } = extractBlogInfo(normalizedUrl);
            
            // Fire-and-forget: ping RSS services asynchronously
            // Using .then() instead of await ensures job success is never blocked by RSS pinging
            pingMultipleServices(servicesToPing, feedUrl, blogName, blogUrl)
              .then(results => {
                // Store all ping results in database
                return Promise.all(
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
              })
              .then(storedPings => {
                const successCount = storedPings.filter(p => p.status === 'success').length;
                console.log(`[JobProcessor] RSS ping results: ${successCount}/${storedPings.length} successful for ${normalizedUrl}`);
              })
              .catch(error => {
                console.error(`[JobProcessor] RSS ping failed for ${normalizedUrl}:`, error);
                // RSS ping failure never affects job status
              });
          } else if (!autoPingEnabled) {
            console.log(`[JobProcessor] Auto-ping disabled - skipping RSS ping for ${normalizedUrl}`);
          }

          return;
        }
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

  // Trigger webhook for job failure (fire-and-forget)
  const updatedJob = await storage.getPublishJob(jobId);
  if (updatedJob) {
    triggerJobWebhook(updatedJob, 'job.failed').catch(err => {
      console.error(`[JobProcessor] Failed to trigger webhook for job ${jobId}:`, err);
    });
  }

  // Auto-update risk scores after failure (fire-and-forget)
  storage.calculateEngineRiskScore(engine.id)
    .then(score => storage.updateEngineRiskScore(engine.id, score))
    .catch(err => console.error(`[JobProcessor] Failed to update engine risk score:`, err));
  
  if (job.domainId) {
    storage.calculateDomainRiskScore(job.domainId)
      .then(score => storage.updateDomainRiskScore(job.domainId!, score))
      .catch(err => console.error(`[JobProcessor] Failed to update domain risk score:`, err));
  }
}
