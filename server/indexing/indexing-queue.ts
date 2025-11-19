/**
 * Indexing Queue Management
 * 
 * Manages queued URLs for intelligent batched/staggered indexing.
 * Provides methods to add URLs, process batches with delays, and manage retry logic.
 */

import { storage, indexingStorage } from "../storage";
import { IndexNowClient } from "./indexnow-client";
import { getDefaultProvider } from "./config";
import type { IndexingConfig } from "@shared/schema";

/**
 * Helper function to chunk array into smaller batches
 */
function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Helper function to sleep/delay execution
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calculate random delay with jitter
 */
function getRandomDelay(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Indexing Queue Class
 * Manages pending URLs and processes them in batches with configurable delays
 */
export class IndexingQueue {
  private client: IndexNowClient;
  private isProcessing = false;
  private lastProcessedAt: Date | null = null;

  constructor() {
    this.client = new IndexNowClient();
  }

  /**
   * Add URLs to the pending queue
   */
  async addUrls(urls: string[], publishJobIds?: string[]): Promise<void> {
    if (urls.length === 0) {
      return;
    }

    console.log(`[IndexingQueue] Adding ${urls.length} URLs to queue`);

    for (let i = 0; i < urls.length; i++) {
      const url = urls[i];
      const publishJobId = publishJobIds?.[i];
      
      try {
        await storage.addPendingIndexUrl({
          url,
          publishJobId: publishJobId || null,
          priority: 0,
        });
      } catch (error: any) {
        console.error(`[IndexingQueue] Failed to add URL to queue: ${url}`, error.message);
      }
    }

    console.log(`[IndexingQueue] Successfully added URLs to queue`);
  }

  /**
   * Process a single batch of pending URLs
   * Returns the number of URLs processed
   */
  async processBatch(): Promise<number> {
    if (this.isProcessing) {
      console.log('[IndexingQueue] Already processing, skipping...');
      return 0;
    }

    this.isProcessing = true;

    try {
      // Get current config
      const config = await storage.getIndexingConfig();
      
      // Get pending URLs (up to batch size)
      const pendingUrls = await storage.getPendingIndexUrls(config.batchSize);
      
      if (pendingUrls.length === 0) {
        console.log('[IndexingQueue] No pending URLs to process');
        return 0;
      }

      console.log(`[IndexingQueue] Processing batch of ${pendingUrls.length} URLs`);

      // Extract URLs and IDs
      const urls = pendingUrls.map(p => p.url);
      const urlIds = pendingUrls.map(p => p.id);
      const publishJobIds = pendingUrls.map(p => p.publishJobId).filter(Boolean) as string[];

      // Submit batch to IndexNow
      try {
        const provider = getDefaultProvider();
        const results = await this.client.submitUrls(urls, provider);

        // Process results and update queue
        for (let i = 0; i < results.length; i++) {
          const result = results[i];
          const urlId = urlIds[i];
          const url = urls[i];
          const publishJobId = publishJobIds[i];

          if (result.success) {
            // Remove from queue on success
            await storage.removePendingIndexUrl(urlId);
            console.log(`[IndexingQueue] Successfully indexed: ${url}`);

            // Create indexing submission record if we have a publish job
            if (publishJobId) {
              await indexingStorage.createIndexingSubmission({
                publishJobId,
                url,
                service: provider,
                status: 'success',
                responseData: result.responseData,
              });
            }
          } else {
            // Increment retry count and update error
            const pendingUrl = pendingUrls[i];
            const newRetryCount = pendingUrl.retryCount + 1;

            if (newRetryCount >= config.maxRetries) {
              // Max retries exceeded, remove from queue
              await storage.removePendingIndexUrl(urlId);
              console.error(`[IndexingQueue] Max retries exceeded for: ${url}`);

              // Create failed submission record
              if (publishJobId) {
                await indexingStorage.createIndexingSubmission({
                  publishJobId,
                  url,
                  service: provider,
                  status: 'failed',
                  errorMessage: result.errorMessage || 'Max retries exceeded',
                });
              }
            } else {
              // Update retry count and error
              await storage.updatePendingIndexUrl(urlId, {
                retryCount: newRetryCount,
                lastError: result.errorMessage || 'Unknown error',
              });
              console.warn(`[IndexingQueue] Failed to index (retry ${newRetryCount}/${config.maxRetries}): ${url}`);
            }
          }
        }

        this.lastProcessedAt = new Date();
        return pendingUrls.length;
      } catch (error: any) {
        console.error('[IndexingQueue] Batch processing error:', error.message);
        
        // Increment retry count for all URLs in this batch
        for (const urlId of urlIds) {
          const pendingUrl = pendingUrls.find(p => p.id === urlId);
          if (pendingUrl) {
            const newRetryCount = pendingUrl.retryCount + 1;
            if (newRetryCount >= config.maxRetries) {
              await storage.removePendingIndexUrl(urlId);
            } else {
              await storage.updatePendingIndexUrl(urlId, {
                retryCount: newRetryCount,
                lastError: error.message,
              });
            }
          }
        }
        
        return 0;
      }
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Process all pending URLs with configured delays between batches
   * Used for manual "process all" operations
   */
  async processAllWithDelay(): Promise<{ processed: number; batches: number }> {
    const config = await storage.getIndexingConfig();
    const allPending = await storage.getPendingIndexUrls(10000); // Get up to 10k URLs

    if (allPending.length === 0) {
      console.log('[IndexingQueue] No pending URLs to process');
      return { processed: 0, batches: 0 };
    }

    console.log(`[IndexingQueue] Processing all ${allPending.length} pending URLs with delays`);

    const batches = chunk(allPending, config.batchSize);
    let totalProcessed = 0;

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      
      // Process this batch
      const processed = await this.processBatch();
      totalProcessed += processed;

      // Add delay before next batch (except for last batch)
      if (i < batches.length - 1) {
        const delay = config.randomizeDelay
          ? getRandomDelay(config.minDelay, config.maxDelay)
          : config.minDelay;

        console.log(`[IndexingQueue] Waiting ${delay}ms before next batch...`);
        await sleep(delay);
      }
    }

    console.log(`[IndexingQueue] Completed processing ${totalProcessed} URLs in ${batches.length} batches`);
    return { processed: totalProcessed, batches: batches.length };
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<{
    pending: number;
    lastProcessedAt: Date | null;
    isProcessing: boolean;
  }> {
    const pending = await storage.getPendingIndexUrlsCount();
    
    return {
      pending,
      lastProcessedAt: this.lastProcessedAt,
      isProcessing: this.isProcessing,
    };
  }

  /**
   * Clear all pending URLs (admin function)
   */
  async clearQueue(): Promise<number> {
    return await storage.clearPendingIndexUrls();
  }
}

// Export singleton instance
export const indexingQueue = new IndexingQueue();
