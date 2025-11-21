# 4 Minute SEO Integration Guide

## Overview

This guide explains how to integrate **4 Minute SEO** (content generation system) with **4.MAN** (content distribution orchestration platform). This integration enables automated publishing of AI-generated content across your network of 50-100+ publishing engines.

## Integration Flow

```
4 Minute SEO → Generates Content → API Call → 4.MAN → Distributes to Engines
```

**4 Minute SEO** generates SEO-optimized content using AI, then sends it to **4.MAN** via secure API endpoints. 4.MAN handles the distribution, publishing your content across Telegraph clones, WordPress sites, GitHub Gists, Netlify static sites, Pastebin, and custom platforms.

---

## Setup Instructions

### Step 1: Access 4.MAN Admin Panel

1. Navigate to your 4.MAN deployment URL
2. Click **"Login with Replit"**
3. Authenticate using Google, GitHub, or email
4. You'll be redirected to the admin dashboard

### Step 2: Configure Publishing Engines

Before integrating with 4 Minute SEO, ensure you have publishing engines configured:

1. Navigate to **Engines** page in the sidebar
2. Click **"Create Engine"** or **"Bulk Import Engines"**
3. Configure at least one engine with:
   - **Platform type**: Telegraph, WordPress, GitHub Gist, Pastebin, or Netlify
   - **Credentials**: API keys, tokens, or authentication details
   - **Domains**: Assign domains (optional but recommended)
   - **Rate limits**: Set hourly/daily publishing limits
4. Ensure the engine status is **"Active"** (not paused or disabled)

**Tip**: Use the **Engine Cloning** feature to quickly duplicate configurations for similar engines.

### Step 3: Generate API Key for 4 Minute SEO

1. Navigate to **API Keys** page in the sidebar
2. Click **"Create API Key"**
3. Fill in the form:
   - **Name**: `4 Minute SEO Integration`
   - **Scope**: `external_api` (required for external API access)
   - **Expiration**: Set to 365 days or longer (recommended for automation)
4. Click **"Create"**
5. **IMPORTANT**: Copy the generated API key immediately - it will only be shown once!
   - Format: `4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
   - Store securely in your 4 Minute SEO environment variables

### Step 4: Configure Webhooks (Optional but Recommended)

Webhooks allow 4 Minute SEO to receive real-time notifications when publishing jobs complete:

1. Navigate to **Webhooks** page in the sidebar
2. Click **"Create Webhook"**
3. Configure webhook settings:
   - **Name**: `4 Minute SEO Webhook`
   - **URL**: Your 4 Minute SEO webhook receiver endpoint
     - Example: `https://your-4min-seo-app.replit.app/api/webhooks/4man`
   - **Events**: Select `job.completed` and `job.failed`
   - **Secret**: Generate a secure random string (32+ characters)
     - This will be used to verify webhook signatures
   - **Max Retries**: 3 (recommended)
   - **Retry Delay**: 60 seconds (recommended)
   - **Timeout**: 30 seconds (recommended)
4. Click **"Create Webhook"**
5. Save the webhook secret for signature verification in 4 Minute SEO

### Step 5: Store Credentials in 4 Minute SEO

In your 4 Minute SEO application, configure the following environment variables:

```bash
# 4.MAN API Configuration
FOURMAN_API_URL=https://your-4man-app.replit.app
FOURMAN_API_KEY=4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Webhook Configuration (if using webhooks)
FOURMAN_WEBHOOK_SECRET=your-32-character-webhook-secret
```

---

## Usage Examples

### Example 1: Create Campaign with Auto-Publish

After 4 Minute SEO generates content, send it to 4.MAN:

```javascript
// 4 Minute SEO - After content generation
const response = await fetch(`${process.env.FOURMAN_API_URL}/api/external/campaigns`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': process.env.FOURMAN_API_KEY,
  },
  body: JSON.stringify({
    name: `SEO Campaign - ${new Date().toISOString().split('T')[0]}`,
    externalId: `4min-seo-${campaignId}`, // Your internal campaign ID
    content: [
      {
        title: "10 Best SEO Practices for 2024",
        content: "<h1>10 Best SEO Practices for 2024</h1><p>Generated HTML content...</p>",
        slug: "10-best-seo-practices-2024",
      },
      {
        title: "Ultimate Guide to Content Marketing",
        content: "<h1>Ultimate Guide to Content Marketing</h1><p>More content...</p>",
        slug: "ultimate-guide-content-marketing",
      },
    ],
    autoPublish: true, // Automatically start publishing
    publishSettings: {
      enginesPerContent: 2, // Publish each article to 2 engines
      // targetEngines: ['engine-id-1', 'engine-id-2'], // Optional: specific engines
    },
  }),
});

const result = await response.json();
console.log('Campaign created:', result.campaign.id);
console.log('Jobs created:', result.jobs.length);
```

**Response:**
```json
{
  "campaign": {
    "id": "abc-123-def",
    "name": "SEO Campaign - 2024-11-21",
    "externalId": "4min-seo-12345",
    "status": "active",
    "totalItems": 2,
    "completedItems": 0
  },
  "content": [...],
  "jobs": [
    {
      "id": "job-1",
      "contentId": "content-1",
      "engineId": "engine-1",
      "status": "queued"
    },
    ...
  ]
}
```

### Example 2: Add Content to Existing Campaign

```javascript
const response = await fetch(
  `${process.env.FOURMAN_API_URL}/api/external/campaigns/${campaignId}/content`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': process.env.FOURMAN_API_KEY,
    },
    body: JSON.stringify({
      content: [
        {
          title: "New Article Title",
          content: "<h1>New Article</h1><p>Fresh content...</p>",
          slug: "new-article-slug",
        },
      ],
      autoPublish: true,
      publishSettings: {
        enginesPerContent: 1,
      },
    }),
  }
);

const result = await response.json();
```

### Example 3: Check Campaign Status

```javascript
const response = await fetch(
  `${process.env.FOURMAN_API_URL}/api/external/campaigns/${campaignId}/status`,
  {
    headers: {
      'X-API-Key': process.env.FOURMAN_API_KEY,
    },
  }
);

const status = await response.json();

console.log(`Campaign: ${status.campaign.name}`);
console.log(`Progress: ${status.stats.completedJobs}/${status.stats.totalJobs} jobs completed`);
console.log(`Success Rate: ${((status.stats.successfulJobs / status.stats.totalJobs) * 100).toFixed(1)}%`);

// Check recent jobs
status.recentJobs.forEach(job => {
  console.log(`- ${job.status}: ${job.publishedUrl || 'pending'}`);
});
```

### Example 4: Handle Webhook Notifications

In your 4 Minute SEO application, create a webhook receiver:

```javascript
// /api/webhooks/4man
import crypto from 'crypto';

export async function POST(request) {
  const signature = request.headers.get('X-Webhook-Signature');
  const body = await request.text();
  
  // Verify webhook signature
  const expectedSignature = 'sha256=' + crypto
    .createHmac('sha256', process.env.FOURMAN_WEBHOOK_SECRET)
    .update(body)
    .digest('hex');
  
  if (signature !== expectedSignature) {
    return new Response('Invalid signature', { status: 401 });
  }
  
  const payload = JSON.parse(body);
  
  // Handle webhook events
  switch (payload.event) {
    case 'job.completed':
      console.log(`Job ${payload.data.job.id} published successfully!`);
      console.log(`URL: ${payload.data.job.publishedUrl}`);
      // Update your database, send notifications, etc.
      break;
      
    case 'job.failed':
      console.log(`Job ${payload.data.job.id} failed:`, payload.data.job.errorMessage);
      // Handle failure, retry logic, etc.
      break;
  }
  
  return new Response('OK', { status: 200 });
}
```

---

## Best Practices

### 1. Batch Content Submissions

Instead of sending one article at a time, batch multiple articles in a single request:

```javascript
// ✅ GOOD - Batch 10-50 articles per request
{
  content: articles.slice(0, 50),
  autoPublish: true
}

// ❌ BAD - One request per article
for (const article of articles) {
  await createCampaign({ content: [article] });
}
```

**Benefits:**
- Fewer API calls (stays within rate limits)
- Better performance
- Easier campaign management

### 2. Use External IDs for Tracking

Always include `externalId` to link 4.MAN campaigns to your 4 Minute SEO campaigns:

```javascript
{
  externalId: `4min-seo-campaign-${yourCampaignId}`,
  // ...
}
```

This allows you to:
- Query campaigns by your internal ID
- Avoid duplicate campaign creation
- Track publishing status across systems

### 3. Monitor Publishing Progress

Poll the `/api/external/campaigns/:id/status` endpoint to track progress:

```javascript
async function waitForCompletion(campaignId) {
  let attempts = 0;
  const maxAttempts = 60; // 5 minutes with 5s intervals
  
  while (attempts < maxAttempts) {
    const response = await fetch(
      `${process.env.FOURMAN_API_URL}/api/external/campaigns/${campaignId}/status`,
      { headers: { 'X-API-Key': process.env.FOURMAN_API_KEY } }
    );
    const status = await response.json();
    
    if (status.campaign.status === 'completed') {
      return status;
    }
    
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5s
    attempts++;
  }
  
  throw new Error('Timeout waiting for campaign completion');
}
```

### 4. Handle Rate Limits

4.MAN respects engine rate limits. If engines are at capacity:

- Jobs will be queued (not rejected)
- Publishing will resume when rate limits reset
- Monitor the `/jobs` page in 4.MAN dashboard

### 5. Error Handling

Always handle API errors gracefully:

```javascript
try {
  const response = await fetch(url, options);
  
  if (!response.ok) {
    const error = await response.json();
    console.error('4.MAN API Error:', error);
    
    if (response.status === 401) {
      // Invalid API key
    } else if (response.status === 429) {
      // Rate limited - retry with backoff
    } else if (response.status === 400) {
      // Validation error - check request format
    }
  }
  
  return await response.json();
} catch (error) {
  console.error('Network error:', error);
  // Retry logic
}
```

---

## Troubleshooting

### Issue: API Key Not Working

**Symptoms:** `401 Unauthorized` responses

**Solutions:**
1. Verify API key is correct (check for typos, extra spaces)
2. Ensure API key has `external_api` scope
3. Check API key expiration date in 4.MAN dashboard
4. Confirm API key hasn't been revoked

### Issue: Jobs Not Publishing

**Symptoms:** Jobs created but stuck in "queued" status

**Solutions:**
1. Check if engines are enabled (not paused/disabled)
2. Verify engine credentials are valid
3. Check rate limits - engines may be at capacity
4. Review engine health in **Fleet Health** dashboard
5. Check Redis connection (queue system requires Redis)

### Issue: Content Rejected

**Symptoms:** `400 Bad Request` with validation errors

**Solutions:**
1. Ensure `content` array has at least 1 item
2. Verify each content item has required fields:
   - `title`: Non-empty string
   - `content`: Non-empty HTML string
   - `slug`: Optional, alphanumeric with hyphens
3. Limit batches to 100 items maximum per request

### Issue: Webhook Not Receiving Events

**Symptoms:** Webhooks not arriving at your endpoint

**Solutions:**
1. Verify webhook URL is accessible (public HTTPS endpoint)
2. Check webhook is enabled in 4.MAN
3. Review webhook delivery logs in **Webhooks** page
4. Ensure your endpoint returns 200 status quickly (<5s)
5. Check webhook signature verification logic

---

## Advanced Configuration

### Custom Engine Selection

Target specific engines for different content types:

```javascript
{
  content: technicalArticles,
  publishSettings: {
    targetEngines: ['wordpress-tech-blog', 'medium-tech'], // WordPress + Medium
    enginesPerContent: 2,
  }
}

{
  content: generalContent,
  publishSettings: {
    targetEngines: ['telegraph-general', 'pastebin-general'], // Telegraph + Pastebin
    enginesPerContent: 2,
  }
}
```

### Campaign Lifecycle Management

```javascript
// 1. Create campaign
const { campaign } = await createCampaign({
  name: "Week 47 Content",
  content: initialArticles,
  autoPublish: false, // Don't publish yet
});

// 2. Add more content over time
await addContent(campaign.id, moreArticles);

// 3. Review content in 4.MAN dashboard
// 4. Manually publish from dashboard, or:

await fetch(`${FOURMAN_API_URL}/api/campaigns/${campaign.id}/publish`, {
  method: 'POST',
  headers: { 'X-API-Key': API_KEY },
  body: JSON.stringify({ enginesPerContent: 3 }),
});
```

---

## Support

For issues or questions:

1. Check the **API Documentation** at `/api-docs` in 4.MAN
2. Review **Webhook Setup Guide** for webhook integration
3. Check **System Overview** for architecture details
4. Contact your system administrator

---

## Next Steps

- [API Reference](./api-reference.md) - Complete API endpoint documentation
- [Webhook Guide](./webhook-guide.md) - Advanced webhook configuration
- [System Overview](./system-overview.md) - Architecture and capabilities
