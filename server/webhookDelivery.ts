import crypto from 'crypto';
import type { WebhookConfig, WebhookDelivery, PublishJob, Campaign } from '@shared/schema';
import { storage } from './storage';

// Global interval for background retry poller
let retryPollerInterval: NodeJS.Timeout | null = null;

/**
 * Generate HMAC-SHA256 signature for webhook payload
 */
function generateSignature(payload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
}

/**
 * Trigger webhook for a job completion event
 */
export async function triggerJobWebhook(
  job: PublishJob,
  eventType: 'job.completed' | 'job.failed'
): Promise<void> {
  try {
    // Get all active webhook configs that listen for this event
    const webhooks = await storage.getActiveWebhooksByEvent(eventType);
    
    if (webhooks.length === 0) {
      return;
    }

    // Prepare payload (use sanitized DTO)
    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data: {
        job: {
          id: job.id,
          status: job.status,
          publishedUrl: job.publishedUrl,
          errorMessage: job.errorMessage,
          completedAt: job.completedAt,
        },
      },
    };

    // Trigger webhooks in parallel
    await Promise.all(
      webhooks.map(webhook => deliverWebhook(webhook, payload, job.id, undefined))
    );
  } catch (error) {
    console.error('[WebhookDelivery] Error triggering job webhook:', error);
  }
}

/**
 * Trigger webhook for campaign completion event
 */
export async function triggerCampaignWebhook(
  campaign: Campaign,
  eventType: 'campaign.completed' | 'campaign.failed'
): Promise<void> {
  try {
    const webhooks = await storage.getActiveWebhooksByEvent(eventType);
    
    if (webhooks.length === 0) {
      return;
    }

    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data: {
        campaign: {
          id: campaign.id,
          name: campaign.name,
          status: campaign.status,
          totalItems: campaign.totalItems,
          completedItems: campaign.completedItems,
          failedItems: campaign.failedItems,
          completedAt: campaign.completedAt,
        },
      },
    };

    await Promise.all(
      webhooks.map(webhook => deliverWebhook(webhook, payload, undefined, campaign.id))
    );
  } catch (error) {
    console.error('[WebhookDelivery] Error triggering campaign webhook:', error);
  }
}

/**
 * Deliver webhook with retry logic and exponential backoff
 * @param deliveryId - Existing delivery ID for retries (undefined for first attempt)
 */
async function deliverWebhook(
  config: WebhookConfig,
  payload: any,
  jobId?: string,
  campaignId?: string,
  attempt: number = 1,
  deliveryId?: string
): Promise<void> {
  const payloadString = JSON.stringify(payload);
  const signature = generateSignature(payloadString, config.secret);

  let delivery: WebhookDelivery | null = null;

  try {
    // Create delivery record on first attempt only
    if (!deliveryId) {
      delivery = await storage.createWebhookDelivery({
        webhookConfigId: config.id,
        eventType: payload.event,
        jobId,
        campaignId,
        requestPayload: payload,
        attempt,
        status: 'pending',
      });
      deliveryId = delivery.id;
    } else {
      // Update existing delivery record for retry attempt
      await storage.updateWebhookDelivery(deliveryId, {
        attempt,
        status: 'pending',
      });
      // Create minimal delivery object with ID for subsequent operations
      delivery = { id: deliveryId } as WebhookDelivery;
    }

    // Prepare headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': '4MAN-Webhook/1.0',
      'X-Webhook-Signature': signature,
      'X-Webhook-ID': delivery.id,
      'X-Webhook-Event': payload.event,
      ...((config.headers as Record<string, string>) || {}),
    };

    // Make HTTP request with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeoutSeconds * 1000);

    const response = await fetch(config.url, {
      method: 'POST',
      headers,
      body: payloadString,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const responseBody = await response.text().catch(() => '');

    // Only 2xx status codes are considered successful
    if (response.status >= 200 && response.status < 300) {
      await storage.updateWebhookDelivery(delivery.id, {
        status: 'success',
        responseStatus: response.status,
        responseBody,
        deliveredAt: new Date(),
        nextRetryAt: null, // Clear any stale retry timestamp from previous attempts
        errorMessage: null, // Clear any error message from previous attempts
      });

      console.log(`[WebhookDelivery] Successfully delivered webhook ${delivery.id} to ${config.url} (HTTP ${response.status})`);
    } else {
      // Non-2xx responses are failures - log response details before throwing for retry
      const errorMsg = `HTTP ${response.status}: ${responseBody.substring(0, 200)}`;
      
      // Determine if we should retry based on attempts remaining
      if (attempt <= config.maxRetries) {
        const nextRetryAt = new Date(Date.now() + config.retryDelaySeconds * 1000 * attempt);
        // Keep as 'pending' during retries so monitoring knows it's still in-flight
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'pending',
          responseStatus: response.status,
          responseBody,
          errorMessage: errorMsg,
          nextRetryAt,
        });
        
        // Schedule retry with exponential backoff - reuse same delivery record
        setTimeout(() => {
          deliverWebhook(config, payload, jobId, campaignId, attempt + 1, delivery!.id);
        }, config.retryDelaySeconds * 1000 * attempt);
        
        console.error(`[WebhookDelivery] HTTP error ${response.status}, scheduling retry (attempt ${attempt}/${config.maxRetries + 1})`);
      } else {
        // Final failure - no more retries, mark as failed
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'failed',
          responseStatus: response.status,
          responseBody,
          errorMessage: errorMsg,
          nextRetryAt: null, // Clear retry timestamp - no more retries
        });
        
        console.error(`[WebhookDelivery] Final failure after ${attempt} attempts: ${errorMsg}`);
      }
    }
  } catch (error) {
    // Provide detailed error messages for debugging
    let errorMessage: string;
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        errorMessage = `Request timeout after ${config.timeoutSeconds}s`;
      } else if (error.message.includes('ENOTFOUND')) {
        errorMessage = `DNS resolution failed: ${error.message}`;
      } else if (error.message.includes('ECONNREFUSED')) {
        errorMessage = `Connection refused: ${error.message}`;
      } else if (error.message.includes('certificate')) {
        errorMessage = `TLS/SSL certificate error: ${error.message}`;
      } else {
        errorMessage = error.message;
      }
    } else {
      errorMessage = 'Unknown error';
    }
    
    console.error(`[WebhookDelivery] Delivery failed (attempt ${attempt}/${config.maxRetries + 1}):`, errorMessage);

    if (delivery) {
      // Schedule retry if attempts remaining
      if (attempt <= config.maxRetries) {
        const nextRetryAt = new Date(Date.now() + config.retryDelaySeconds * 1000 * attempt);
        
        // Keep as 'pending' during retries so monitoring knows it's still in-flight
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'pending',
          errorMessage,
          nextRetryAt,
        });

        // Schedule retry with exponential backoff - reuse same delivery record
        setTimeout(() => {
          deliverWebhook(config, payload, jobId, campaignId, attempt + 1, delivery!.id);
        }, config.retryDelaySeconds * 1000 * attempt);
      } else {
        // Final failure - no more retries, mark as failed
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'failed',
          errorMessage,
          nextRetryAt: null, // Clear retry timestamp - no more retries
        });
      }
    }
  }
}

/**
 * Test webhook delivery (for manual testing)
 */
export async function deliverTestWebhook(
  config: WebhookConfig,
  payload: any
): Promise<void> {
  await deliverWebhook(config, payload, undefined, undefined, 1);
}

/**
 * Process stale webhook retries (deliveries with nextRetryAt in the past)
 * This function is called on server startup and by the background poller
 * to handle retries that were pending when the server restarted.
 */
async function processStaleRetries(): Promise<void> {
  try {
    // Get all pending deliveries with nextRetryAt in the past
    const staleDeliveries = await storage.getPendingWebhookDeliveries();
    
    if (staleDeliveries.length === 0) {
      return;
    }

    console.log(`[WebhookDelivery] Found ${staleDeliveries.length} stale webhook deliveries, processing...`);

    // Process each stale delivery
    for (const delivery of staleDeliveries) {
      // Declare variables outside try block so they're accessible in catch
      let config: WebhookConfig | null = null;
      let nextAttempt = 0;
      
      try {
        // Get the webhook config
        config = await storage.getWebhookConfigById(delivery.webhookConfigId);
        
        if (!config || !config.isActive) {
          // Config disabled or deleted - mark delivery as failed
          await storage.updateWebhookDelivery(delivery.id, {
            status: 'failed',
            errorMessage: 'Webhook config disabled or deleted',
            nextRetryAt: null,
          });
          continue;
        }

        // Reconstruct the payload from the delivery record
        const payload = delivery.requestPayload;

        // Calculate and persist next attempt number BEFORE calling deliverWebhook
        // This ensures attempt counter progresses even if deliverWebhook throws early
        nextAttempt = (delivery.attempt ?? 0) + 1;
        
        // Mark delivery as in-flight by clearing nextRetryAt
        // This prevents overlapping poller runs from processing the same delivery twice
        await storage.updateWebhookDelivery(delivery.id, {
          attempt: nextAttempt,
          status: 'pending',
          nextRetryAt: null, // Clear to prevent duplicate processing
        });

        // Retry the delivery with next attempt number
        await deliverWebhook(
          config,
          payload,
          delivery.jobId || undefined,
          delivery.campaignId || undefined,
          nextAttempt,
          delivery.id
        );
      } catch (error) {
        console.error(`[WebhookDelivery] Error processing stale delivery ${delivery.id}:`, error);
        
        // Defensive handling: If deliverWebhook throws before completing, restore nextRetryAt
        // This ensures delivery isn't stuck in limbo with nextRetryAt=null
        try {
          if (config && nextAttempt > 0 && nextAttempt <= config.maxRetries) {
            // Schedule retry with exponential backoff
            const retryDelay = config.retryDelaySeconds * 1000 * nextAttempt;
            await storage.updateWebhookDelivery(delivery.id, {
              nextRetryAt: new Date(Date.now() + retryDelay),
              errorMessage: error instanceof Error ? error.message : String(error),
            });
            console.log(`[WebhookDelivery] Scheduled retry for delivery ${delivery.id} (attempt ${nextAttempt})`);
          } else {
            // No more retries or config missing - mark as failed
            await storage.updateWebhookDelivery(delivery.id, {
              status: 'failed',
              nextRetryAt: null,
              errorMessage: error instanceof Error ? error.message : String(error),
            });
            console.log(`[WebhookDelivery] Marked delivery ${delivery.id} as failed after ${nextAttempt} attempts`);
          }
        } catch (updateError) {
          console.error(`[WebhookDelivery] Failed to update delivery ${delivery.id} after error:`, updateError);
        }
      }
    }
  } catch (error) {
    console.error('[WebhookDelivery] Error processing stale retries:', error);
  }
}

/**
 * Start background poller to check for stale retries every minute
 * This ensures retries are processed even after server restarts
 */
export function startWebhookRetryPoller(): void {
  if (retryPollerInterval) {
    console.log('[WebhookDelivery] Retry poller already running');
    return;
  }

  console.log('[WebhookDelivery] Starting background retry poller (60s interval)');
  
  // Run immediately on startup
  processStaleRetries().catch(err => {
    console.error('[WebhookDelivery] Initial stale retry processing failed:', err);
  });

  // Then run every minute
  retryPollerInterval = setInterval(() => {
    processStaleRetries().catch(err => {
      console.error('[WebhookDelivery] Background retry processing failed:', err);
    });
  }, 60_000); // 60 seconds
}

/**
 * Stop background retry poller (for graceful shutdown)
 */
export function stopWebhookRetryPoller(): void {
  if (retryPollerInterval) {
    clearInterval(retryPollerInterval);
    retryPollerInterval = null;
    console.log('[WebhookDelivery] Stopped background retry poller');
  }
}
