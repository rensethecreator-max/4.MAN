import crypto from 'crypto';
import type { WebhookConfig, WebhookDelivery, PublishJob, Campaign } from '@shared/schema';
import { storage } from './storage';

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
 */
async function deliverWebhook(
  config: WebhookConfig,
  payload: any,
  jobId?: string,
  campaignId?: string,
  attempt: number = 1
): Promise<void> {
  const payloadString = JSON.stringify(payload);
  const signature = generateSignature(payloadString, config.secret);

  let delivery: WebhookDelivery | null = null;

  try {
    // Create delivery record
    delivery = await storage.createWebhookDelivery({
      webhookConfigId: config.id,
      eventType: payload.event,
      jobId,
      campaignId,
      requestPayload: payload,
      attempt,
      status: 'pending',
    });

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

    // Log success
    await storage.updateWebhookDelivery(delivery.id, {
      status: 'success',
      responseStatus: response.status,
      responseBody: await response.text().catch(() => ''),
      deliveredAt: new Date(),
    });

    console.log(`[WebhookDelivery] Successfully delivered webhook ${delivery.id} to ${config.url}`);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    console.error(`[WebhookDelivery] Delivery failed (attempt ${attempt}/${config.maxRetries + 1}):`, errorMessage);

    if (delivery) {
      // Schedule retry if attempts remaining
      if (attempt <= config.maxRetries) {
        const nextRetryAt = new Date(Date.now() + config.retryDelaySeconds * 1000 * attempt);
        
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'failed',
          errorMessage,
          nextRetryAt,
        });

        // Schedule retry with exponential backoff
        setTimeout(() => {
          deliverWebhook(config, payload, jobId, campaignId, attempt + 1);
        }, config.retryDelaySeconds * 1000 * attempt);
      } else {
        // Final failure
        await storage.updateWebhookDelivery(delivery.id, {
          status: 'failed',
          errorMessage,
        });
      }
    }
  }
}
