# 4.MAN Webhook Setup Guide

## Overview

Webhooks provide real-time notifications when publishing jobs and campaigns complete in 4.MAN. Instead of polling for status updates, your application (like 4 Minute SEO) receives instant HTTP POST callbacks when events occur.

---

## Events

4.MAN supports the following webhook events:

| Event | Description | Triggered When |
|-------|-------------|----------------|
| `job.completed` | Publishing job succeeded | Article successfully published to an engine |
| `job.failed` | Publishing job failed | Article failed to publish after all retries |
| `campaign.completed` | Campaign finished | All jobs in campaign are complete (success or failed) |
| `campaign.failed` | Campaign failed | Campaign encountered critical error |

---

## Webhook Configuration

### Step 1: Create Webhook Endpoint

In your application (e.g., 4 Minute SEO), create an endpoint to receive webhooks:

**Express.js Example:**

```javascript
// /api/webhooks/4man
import express from 'express';
import crypto from 'crypto';

const router = express.Router();

router.post('/4man', express.raw({ type: 'application/json' }), (req, res) => {
  // Verify signature (see signature verification section)
  const signature = req.headers['x-webhook-signature'];
  const isValid = verifySignature(req.body, signature, process.env.FOURMAN_WEBHOOK_SECRET);
  
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Parse payload
  const payload = JSON.parse(req.body.toString());
  
  // Handle event
  handleWebhookEvent(payload);
  
  // Respond quickly (< 5 seconds)
  res.status(200).json({ received: true });
});

export default router;
```

**Next.js API Route Example:**

```javascript
// pages/api/webhooks/4man.ts
import type { NextApiRequest, NextApiResponse } from 'next';
import crypto from 'crypto';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  
  // Get raw body for signature verification
  const rawBody = JSON.stringify(req.body);
  const signature = req.headers['x-webhook-signature'] as string;
  
  // Verify signature
  const isValid = verifySignature(rawBody, signature, process.env.FOURMAN_WEBHOOK_SECRET!);
  
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Handle event
  await handleWebhookEvent(req.body);
  
  res.status(200).json({ received: true });
}
```

### Step 2: Configure Webhook in 4.MAN

1. Log in to 4.MAN admin panel
2. Navigate to **Webhooks** page
3. Click **"Create Webhook"**
4. Fill in the configuration:
   - **Name**: `4 Minute SEO Production Webhook`
   - **URL**: `https://your-app.replit.app/api/webhooks/4man`
   - **Events**: Select events you want to receive:
     - ✅ `job.completed`
     - ✅ `job.failed`
     - ✅ `campaign.completed`
     - ✅ `campaign.failed`
   - **Secret**: Generate a strong random secret (32+ characters)
     - Command: `openssl rand -hex 32`
     - Or use: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - **Max Retries**: 3 (recommended)
   - **Retry Delay**: 60 seconds (recommended)
   - **Timeout**: 30 seconds (recommended)
   - **Active**: Enable the webhook
5. Click **"Create Webhook"**
6. **Save the secret** - Store it securely in your environment variables

### Step 3: Store Webhook Secret

Add the webhook secret to your application's environment variables:

```bash
FOURMAN_WEBHOOK_SECRET=your-32-character-webhook-secret-here
```

**Never commit secrets to version control!**

---

## HMAC Signature Verification

4.MAN signs all webhook payloads with HMAC-SHA256 to ensure authenticity. You must verify signatures to protect against spoofed requests.

### How It Works

1. 4.MAN generates HMAC signature: `HMAC-SHA256(payload, secret)`
2. Signature sent in header: `X-Webhook-Signature: sha256={hex_signature}`
3. Your server computes expected signature from payload
4. Compare signatures - reject if they don't match

### Node.js Verification

```javascript
import crypto from 'crypto';

function verifySignature(payload, signatureHeader, secret) {
  // Extract signature from header (format: "sha256=abc123...")
  const receivedSignature = signatureHeader?.replace('sha256=', '');
  
  if (!receivedSignature) {
    return false;
  }
  
  // Compute expected signature
  const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payloadString)
    .digest('hex');
  
  // Constant-time comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(receivedSignature),
    Buffer.from(expectedSignature)
  );
}

// Usage
const isValid = verifySignature(
  req.body,
  req.headers['x-webhook-signature'],
  process.env.FOURMAN_WEBHOOK_SECRET
);

if (!isValid) {
  return res.status(401).json({ error: 'Invalid signature' });
}
```

### Python Verification

```python
import hmac
import hashlib

def verify_signature(payload: str, signature_header: str, secret: str) -> bool:
    """Verify HMAC-SHA256 signature from 4.MAN webhook."""
    if not signature_header:
        return False
    
    # Extract signature (format: "sha256=abc123...")
    received_signature = signature_header.replace('sha256=', '')
    
    # Compute expected signature
    expected_signature = hmac.new(
        secret.encode('utf-8'),
        payload.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    # Constant-time comparison
    return hmac.compare_digest(received_signature, expected_signature)

# Usage (Flask example)
from flask import request, jsonify

@app.route('/api/webhooks/4man', methods=['POST'])
def handle_webhook():
    signature = request.headers.get('X-Webhook-Signature')
    payload = request.get_data(as_text=True)
    
    if not verify_signature(payload, signature, os.environ['FOURMAN_WEBHOOK_SECRET']):
        return jsonify({'error': 'Invalid signature'}), 401
    
    # Handle webhook
    event = request.get_json()
    handle_event(event)
    
    return jsonify({'received': True}), 200
```

### PHP Verification

```php
<?php

function verifySignature($payload, $signatureHeader, $secret) {
    if (empty($signatureHeader)) {
        return false;
    }
    
    // Extract signature (format: "sha256=abc123...")
    $receivedSignature = str_replace('sha256=', '', $signatureHeader);
    
    // Compute expected signature
    $expectedSignature = hash_hmac('sha256', $payload, $secret);
    
    // Constant-time comparison
    return hash_equals($expectedSignature, $receivedSignature);
}

// Usage
$payload = file_get_contents('php://input');
$signature = $_SERVER['HTTP_X_WEBHOOK_SIGNATURE'] ?? '';
$secret = getenv('FOURMAN_WEBHOOK_SECRET');

if (!verifySignature($payload, $signature, $secret)) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid signature']);
    exit;
}

// Handle webhook
$event = json_decode($payload, true);
handleEvent($event);

http_response_code(200);
echo json_encode(['received' => true]);
```

### Ruby Verification

```ruby
require 'openssl'
require 'json'

def verify_signature(payload, signature_header, secret)
  return false if signature_header.nil?
  
  # Extract signature (format: "sha256=abc123...")
  received_signature = signature_header.gsub('sha256=', '')
  
  # Compute expected signature
  expected_signature = OpenSSL::HMAC.hexdigest(
    OpenSSL::Digest.new('sha256'),
    secret,
    payload
  )
  
  # Constant-time comparison
  Rack::Utils.secure_compare(received_signature, expected_signature)
end

# Usage (Sinatra example)
post '/api/webhooks/4man' do
  payload = request.body.read
  signature = request.env['HTTP_X_WEBHOOK_SIGNATURE']
  secret = ENV['FOURMAN_WEBHOOK_SECRET']
  
  unless verify_signature(payload, signature, secret)
    halt 401, { error: 'Invalid signature' }.to_json
  end
  
  # Handle webhook
  event = JSON.parse(payload)
  handle_event(event)
  
  { received: true }.to_json
end
```

---

## Webhook Payloads

### job.completed

Sent when a publishing job successfully completes.

```json
{
  "event": "job.completed",
  "timestamp": "2024-11-21T14:30:00.000Z",
  "data": {
    "job": {
      "id": "job-abc-123",
      "status": "success",
      "publishedUrl": "https://telegra.ph/10-Best-SEO-Practices-11-21",
      "createdAt": "2024-11-21T14:29:00.000Z",
      "completedAt": "2024-11-21T14:30:00.000Z"
    },
    "content": {
      "id": "content-xyz-789",
      "title": "10 Best SEO Practices",
      "slug": "10-best-seo-practices"
    },
    "campaign": {
      "id": "campaign-456",
      "name": "November SEO Campaign",
      "externalId": "4min-seo-12345"
    },
    "engine": {
      "id": "engine-1",
      "name": "Telegraph Main",
      "platformType": "telegraph"
    }
  }
}
```

### job.failed

Sent when a publishing job fails after all retry attempts.

```json
{
  "event": "job.failed",
  "timestamp": "2024-11-21T14:35:00.000Z",
  "data": {
    "job": {
      "id": "job-def-456",
      "status": "failed",
      "errorMessage": "HTTP 401: Invalid API credentials",
      "createdAt": "2024-11-21T14:30:00.000Z",
      "completedAt": "2024-11-21T14:35:00.000Z"
    },
    "content": {
      "id": "content-abc-123",
      "title": "Content Marketing Guide",
      "slug": "content-marketing-guide"
    },
    "campaign": {
      "id": "campaign-456",
      "name": "November SEO Campaign",
      "externalId": "4min-seo-12345"
    },
    "engine": {
      "id": "engine-2",
      "name": "WordPress Blog",
      "platformType": "wordpress"
    }
  }
}
```

### campaign.completed

Sent when all jobs in a campaign finish (successfully or with failures).

```json
{
  "event": "campaign.completed",
  "timestamp": "2024-11-21T15:00:00.000Z",
  "data": {
    "campaign": {
      "id": "campaign-456",
      "name": "November SEO Campaign",
      "externalId": "4min-seo-12345",
      "status": "completed",
      "totalItems": 50,
      "completedItems": 48,
      "failedItems": 2,
      "createdAt": "2024-11-21T14:00:00.000Z",
      "completedAt": "2024-11-21T15:00:00.000Z"
    }
  }
}
```

---

## Event Handling

### Example: Update Database on Job Completion

```javascript
async function handleWebhookEvent(payload) {
  const { event, data } = payload;
  
  switch (event) {
    case 'job.completed':
      await handleJobCompleted(data);
      break;
      
    case 'job.failed':
      await handleJobFailed(data);
      break;
      
    case 'campaign.completed':
      await handleCampaignCompleted(data);
      break;
      
    default:
      console.log('Unknown event:', event);
  }
}

async function handleJobCompleted(data) {
  const { job, content, campaign } = data;
  
  // Update your database
  await db.publishedContent.create({
    data: {
      fourmanJobId: job.id,
      title: content.title,
      publishedUrl: job.publishedUrl,
      platformType: data.engine.platformType,
      campaignId: campaign.externalId, // Your internal campaign ID
      publishedAt: new Date(job.completedAt),
    },
  });
  
  // Send notification
  await sendNotification({
    type: 'success',
    message: `Article "${content.title}" published successfully!`,
    url: job.publishedUrl,
  });
  
  console.log(`✅ Job ${job.id} completed: ${job.publishedUrl}`);
}

async function handleJobFailed(data) {
  const { job, content, campaign } = data;
  
  // Log failure
  await db.failedJobs.create({
    data: {
      fourmanJobId: job.id,
      title: content.title,
      errorMessage: job.errorMessage,
      campaignId: campaign.externalId,
      failedAt: new Date(job.completedAt),
    },
  });
  
  // Alert team
  await sendAlert({
    type: 'error',
    message: `Failed to publish "${content.title}": ${job.errorMessage}`,
    jobId: job.id,
  });
  
  console.error(`❌ Job ${job.id} failed: ${job.errorMessage}`);
}

async function handleCampaignCompleted(data) {
  const { campaign } = data;
  
  // Update campaign status
  await db.campaigns.update({
    where: { externalId: campaign.externalId },
    data: {
      status: 'completed',
      completedAt: new Date(campaign.completedAt),
      stats: {
        total: campaign.totalItems,
        completed: campaign.completedItems,
        failed: campaign.failedItems,
      },
    },
  });
  
  // Calculate success rate
  const successRate = (campaign.completedItems / campaign.totalItems) * 100;
  
  // Send summary
  await sendSummaryEmail({
    campaignName: campaign.name,
    totalArticles: campaign.totalItems,
    published: campaign.completedItems,
    failed: campaign.failedItems,
    successRate: successRate.toFixed(1) + '%',
  });
  
  console.log(`📊 Campaign ${campaign.id} completed: ${successRate.toFixed(1)}% success rate`);
}
```

---

## Retry Mechanism

4.MAN automatically retries failed webhook deliveries:

1. **Immediate Failure**: If webhook endpoint returns non-2xx status or times out
2. **Retry Schedule**: Exponential backoff
   - Attempt 1: Immediate
   - Attempt 2: After `retryDelaySeconds * 1`
   - Attempt 3: After `retryDelaySeconds * 2`
   - Attempt 4: After `retryDelaySeconds * 3`
3. **Max Retries**: Configurable (default: 3)
4. **Final Failure**: After max retries, delivery marked as permanently failed

### Viewing Delivery Logs

1. Navigate to **Webhooks** page in 4.MAN
2. Click on your webhook configuration
3. View **Webhook Deliveries** log
4. See status, attempts, HTTP responses, and errors

---

## Best Practices

### 1. Respond Quickly

Return `200 OK` within 5 seconds:

```javascript
// ✅ Good - Process asynchronously
app.post('/webhooks/4man', async (req, res) => {
  // Verify signature
  if (!verifySignature(req.body, req.headers['x-webhook-signature'], secret)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  // Respond immediately
  res.status(200).json({ received: true });
  
  // Process asynchronously (don't await!)
  processWebhook(req.body).catch(console.error);
});

// ❌ Bad - Slow processing before response
app.post('/webhooks/4man', async (req, res) => {
  await heavyDatabaseOperations(); // Takes 30 seconds!
  res.status(200).json({ received: true });
});
```

### 2. Idempotency

Handle duplicate deliveries gracefully:

```javascript
async function handleJobCompleted(data) {
  const { job } = data;
  
  // Check if already processed
  const existing = await db.publishedContent.findUnique({
    where: { fourmanJobId: job.id },
  });
  
  if (existing) {
    console.log(`Job ${job.id} already processed, skipping`);
    return; // Idempotent - safe to skip
  }
  
  // Process new event
  await db.publishedContent.create({
    data: { fourmanJobId: job.id, /* ... */ },
  });
}
```

### 3. Error Handling

Log errors but still return 200 if possible:

```javascript
app.post('/webhooks/4man', async (req, res) => {
  try {
    // Verify signature
    if (!verifySignature(/* ... */)) {
      return res.status(401).json({ error: 'Invalid signature' });
    }
    
    // Respond first
    res.status(200).json({ received: true });
    
    // Process webhook
    await handleWebhookEvent(req.body);
  } catch (error) {
    // Log error but don't fail the webhook
    console.error('Webhook processing error:', error);
    // Error logged, webhook won't retry since we returned 200
  }
});
```

### 4. Security

- **Always verify signatures** - Never trust unverified webhooks
- **Use HTTPS** - Webhooks only work with HTTPS endpoints
- **Keep secrets secret** - Store in environment variables, never in code
- **Validate payloads** - Check expected fields exist before processing

### 5. Monitoring

Track webhook health:

```javascript
// Track successful deliveries
await metrics.increment('webhooks.received', {
  event: payload.event,
  campaign: payload.data.campaign?.id,
});

// Track processing errors
await metrics.increment('webhooks.errors', {
  event: payload.event,
  error: error.message,
});

// Alert on high failure rate
const failureRate = errors / total;
if (failureRate > 0.1) {
  await sendAlert('Webhook failure rate > 10%');
}
```

---

## Troubleshooting

### Webhooks Not Arriving

**Check:**
1. Webhook is enabled in 4.MAN
2. URL is publicly accessible (HTTPS required)
3. Firewall allows incoming requests
4. No authentication required on webhook endpoint
5. Endpoint returns 200 status within timeout

**Debug:**
- Check webhook delivery logs in 4.MAN dashboard
- View HTTP response codes and error messages
- Test with `curl` or Postman

### Signature Verification Failing

**Common Issues:**
1. **Wrong secret** - Verify secret matches 4.MAN configuration
2. **Payload modification** - Don't parse/modify JSON before verifying
3. **Encoding issues** - Use raw body, not parsed JSON
4. **Header name** - Check `X-Webhook-Signature` (capital X)

**Debug:**
```javascript
console.log('Received signature:', req.headers['x-webhook-signature']);
console.log('Payload:', req.body);
console.log('Expected signature:', computedSignature);
```

### Duplicate Events

**Causes:**
- Webhook retries (endpoint returned non-200)
- Multiple webhook configurations for same events
- Processing took too long, triggered retry

**Solution:**
- Implement idempotency (check job ID before processing)
- Respond with 200 quickly
- Process asynchronously

---

## Testing Webhooks Locally

Use ngrok to expose local development server:

```bash
# Install ngrok
npm install -g ngrok

# Start your local server
npm run dev

# Expose port 3000
ngrok http 3000

# Copy ngrok URL (e.g., https://abc123.ngrok.io)
# Use in 4.MAN webhook configuration: https://abc123.ngrok.io/api/webhooks/4man
```

Or use webhook.site for inspection:

1. Go to https://webhook.site
2. Copy your unique URL
3. Configure in 4.MAN
4. View requests in real-time

---

## Additional Resources

- [Integration Guide](./integration-guide.md) - Complete setup instructions
- [API Reference](./api-reference.md) - External API documentation
- [System Overview](./system-overview.md) - Architecture details

---

## Support

For webhook issues:

1. Check delivery logs in 4.MAN dashboard
2. Verify signature implementation
3. Test endpoint with curl/Postman
4. Review error messages
5. Contact your system administrator
