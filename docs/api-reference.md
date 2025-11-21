# 4.MAN External API Reference

Complete API documentation for integrating external systems (like 4 Minute SEO) with 4.MAN's content distribution platform.

## Base URL

```
https://your-4man-deployment.replit.app
```

## Authentication

All external API endpoints require an API key passed in the `X-API-Key` header:

```
X-API-Key: 4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Creating an API Key

1. Log in to 4.MAN admin panel
2. Navigate to **API Keys** page
3. Click **"Create API Key"**
4. Set scope to `external_api`
5. Copy the generated key (shown only once!)

---

## Endpoints

### 1. Create Campaign with Content

Create a new campaign and add content items in a single request. Optionally trigger automatic publishing.

**Endpoint:** `POST /api/external/campaigns`

**Authentication:** Required (X-API-Key header)

**Request Body:**

```typescript
{
  name: string;              // Campaign name (required)
  externalId?: string;       // Your internal campaign ID (optional)
  content: Array<{           // 1-100 content items (required)
    title: string;           // Article title (required)
    content: string;         // HTML content body (required)
    slug?: string;           // URL-friendly slug (optional)
  }>;
  autoPublish?: boolean;     // Start publishing immediately (default: false)
  publishSettings?: {
    enginesPerContent: number; // How many engines per article (default: 1)
    targetEngines?: string[];  // Specific engine IDs (optional)
  };
}
```

**Response:** `201 Created`

```typescript
{
  campaign: {
    id: string;
    name: string;
    externalId?: string;
    status: 'draft' | 'active' | 'completed';
    totalItems: number;
    completedItems: number;
    failedItems: number;
    createdAt: string; // ISO 8601
  };
  content: Array<{
    id: string;
    title: string;
    slug?: string;
    content: string; // HTML
  }>;
  jobs?: Array<{     // Only present if autoPublish: true
    id: string;
    contentId: string;
    engineId: string;
    status: 'queued' | 'processing' | 'success' | 'failed';
  }>;
}
```

**Example Request (cURL):**

```bash
curl -X POST https://your-4man-app.replit.app/api/external/campaigns \
  -H "Content-Type: application/json" \
  -H "X-API-Key: 4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
  -d '{
    "name": "SEO Campaign - November 2024",
    "externalId": "4min-seo-12345",
    "content": [
      {
        "title": "10 Best SEO Practices",
        "content": "<h1>10 Best SEO Practices</h1><p>Content here...</p>",
        "slug": "10-best-seo-practices"
      },
      {
        "title": "Ultimate Content Marketing Guide",
        "content": "<h1>Content Marketing</h1><p>More content...</p>",
        "slug": "content-marketing-guide"
      }
    ],
    "autoPublish": true,
    "publishSettings": {
      "enginesPerContent": 2
    }
  }'
```

**Example Request (JavaScript):**

```javascript
const response = await fetch('https://your-4man-app.replit.app/api/external/campaigns', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
  body: JSON.stringify({
    name: 'SEO Campaign - November 2024',
    externalId: '4min-seo-12345',
    content: [
      {
        title: '10 Best SEO Practices',
        content: '<h1>10 Best SEO Practices</h1><p>Content here...</p>',
        slug: '10-best-seo-practices',
      },
    ],
    autoPublish: true,
    publishSettings: {
      enginesPerContent: 2,
    },
  }),
});

const result = await response.json();
console.log('Campaign ID:', result.campaign.id);
```

**Example Request (Python):**

```python
import requests

response = requests.post(
    'https://your-4man-app.replit.app/api/external/campaigns',
    headers={
        'Content-Type': 'application/json',
        'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
    json={
        'name': 'SEO Campaign - November 2024',
        'externalId': '4min-seo-12345',
        'content': [
            {
                'title': '10 Best SEO Practices',
                'content': '<h1>10 Best SEO Practices</h1><p>Content here...</p>',
                'slug': '10-best-seo-practices',
            },
        ],
        'autoPublish': True,
        'publishSettings': {
            'enginesPerContent': 2,
        },
    }
)

result = response.json()
print(f"Campaign ID: {result['campaign']['id']}")
```

---

### 2. Add Content to Existing Campaign

Add more content items to an existing campaign and optionally trigger publishing.

**Endpoint:** `POST /api/external/campaigns/:id/content`

**Authentication:** Required (X-API-Key header)

**Path Parameters:**
- `id` (string): Campaign ID

**Request Body:**

```typescript
{
  content: Array<{           // 1-100 content items (required)
    title: string;
    content: string;
    slug?: string;
  }>;
  autoPublish?: boolean;     // Publish new content immediately (default: false)
  publishSettings?: {
    enginesPerContent: number;
    targetEngines?: string[];
  };
}
```

**Response:** `200 OK`

```typescript
{
  campaign: {
    id: string;
    name: string;
    status: string;
    totalItems: number;       // Updated count
    completedItems: number;
    failedItems: number;
  };
  content: Array<{            // Newly added content
    id: string;
    title: string;
    slug?: string;
    content: string;
  }>;
  jobs?: Array<{             // Only if autoPublish: true
    id: string;
    contentId: string;
    engineId: string;
    status: string;
  }>;
}
```

**Example Request (cURL):**

```bash
curl -X POST https://your-4man-app.replit.app/api/external/campaigns/abc-123-def/content \
  -H "Content-Type: application/json" \
  -H "X-API-Key: 4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" \
  -d '{
    "content": [
      {
        "title": "New Article Title",
        "content": "<h1>New Article</h1><p>Fresh content...</p>",
        "slug": "new-article"
      }
    ],
    "autoPublish": true
  }'
```

**Example Request (JavaScript):**

```javascript
const campaignId = 'abc-123-def';
const response = await fetch(
  `https://your-4man-app.replit.app/api/external/campaigns/${campaignId}/content`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
    body: JSON.stringify({
      content: [
        {
          title: 'New Article Title',
          content: '<h1>New Article</h1><p>Fresh content...</p>',
          slug: 'new-article',
        },
      ],
      autoPublish: true,
    }),
  }
);

const result = await response.json();
```

**Example Request (Python):**

```python
campaign_id = 'abc-123-def'
response = requests.post(
    f'https://your-4man-app.replit.app/api/external/campaigns/{campaign_id}/content',
    headers={
        'Content-Type': 'application/json',
        'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
    json={
        'content': [
            {
                'title': 'New Article Title',
                'content': '<h1>New Article</h1><p>Fresh content...</p>',
                'slug': 'new-article',
            },
        ],
        'autoPublish': True,
    }
)
```

---

### 3. Get Campaign Status

Retrieve campaign progress, statistics, and recent publishing jobs.

**Endpoint:** `GET /api/external/campaigns/:id/status`

**Authentication:** Required (X-API-Key header)

**Path Parameters:**
- `id` (string): Campaign ID

**Response:** `200 OK`

```typescript
{
  campaign: {
    id: string;
    name: string;
    externalId?: string;
    status: 'draft' | 'active' | 'completed';
    totalItems: number;
    completedItems: number;
    failedItems: number;
    createdAt: string;
    completedAt?: string;
  };
  stats: {
    totalJobs: number;
    queuedJobs: number;
    processingJobs: number;
    successfulJobs: number;
    failedJobs: number;
  };
  recentJobs: Array<{        // Last 20 jobs
    id: string;
    contentTitle: string;
    engineName: string;
    platformType: string;
    status: 'queued' | 'processing' | 'success' | 'failed';
    publishedUrl?: string;
    errorMessage?: string;
    createdAt: string;
    completedAt?: string;
  }>;
}
```

**Example Request (cURL):**

```bash
curl https://your-4man-app.replit.app/api/external/campaigns/abc-123-def/status \
  -H "X-API-Key: 4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
```

**Example Request (JavaScript):**

```javascript
const campaignId = 'abc-123-def';
const response = await fetch(
  `https://your-4man-app.replit.app/api/external/campaigns/${campaignId}/status`,
  {
    headers: {
      'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
  }
);

const status = await response.json();
console.log(`Progress: ${status.stats.successfulJobs}/${status.stats.totalJobs} completed`);
console.log(`Success rate: ${((status.stats.successfulJobs / status.stats.totalJobs) * 100).toFixed(1)}%`);
```

**Example Request (Python):**

```python
campaign_id = 'abc-123-def'
response = requests.get(
    f'https://your-4man-app.replit.app/api/external/campaigns/{campaign_id}/status',
    headers={'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}
)

status = response.json()
print(f"Progress: {status['stats']['successfulJobs']}/{status['stats']['totalJobs']}")
```

---

### 4. Get Job Details

Retrieve detailed information about a specific publishing job.

**Endpoint:** `GET /api/external/jobs/:id`

**Authentication:** Required (X-API-Key header)

**Path Parameters:**
- `id` (string): Job ID

**Response:** `200 OK`

```typescript
{
  id: string;
  status: 'queued' | 'processing' | 'success' | 'failed';
  contentTitle: string;
  engineName: string;
  platformType: 'telegraph' | 'wordpress' | 'github_gist' | 'pastebin' | 'netlify';
  publishedUrl?: string;     // Only present if status === 'success'
  errorMessage?: string;     // Only present if status === 'failed'
  createdAt: string;         // ISO 8601
  startedAt?: string;
  completedAt?: string;
}
```

**Example Request (cURL):**

```bash
curl https://your-4man-app.replit.app/api/external/jobs/job-123-xyz \
  -H "X-API-Key: 4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
```

**Example Request (JavaScript):**

```javascript
const jobId = 'job-123-xyz';
const response = await fetch(
  `https://your-4man-app.replit.app/api/external/jobs/${jobId}`,
  {
    headers: {
      'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    },
  }
);

const job = await response.json();
if (job.status === 'success') {
  console.log('Published URL:', job.publishedUrl);
} else if (job.status === 'failed') {
  console.error('Error:', job.errorMessage);
}
```

**Example Request (Python):**

```python
job_id = 'job-123-xyz'
response = requests.get(
    f'https://your-4man-app.replit.app/api/external/jobs/{job_id}',
    headers={'X-API-Key': '4man_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}
)

job = response.json()
if job['status'] == 'success':
    print(f"Published URL: {job['publishedUrl']}")
elif job['status'] == 'failed':
    print(f"Error: {job['errorMessage']}")
```

---

## Error Responses

All endpoints return consistent error responses:

### 400 Bad Request

**Validation Error:**

```json
{
  "error": "Validation failed",
  "details": [
    {
      "path": ["content", 0, "title"],
      "message": "Title required"
    }
  ]
}
```

### 401 Unauthorized

**Invalid API Key:**

```json
{
  "error": "Invalid API key"
}
```

### 404 Not Found

**Resource Not Found:**

```json
{
  "error": "Campaign not found"
}
```

or

```json
{
  "error": "Job not found"
}
```

### 429 Too Many Requests

**Rate Limit Exceeded:**

```json
{
  "error": "Rate limit exceeded",
  "retryAfter": 60
}
```

### 500 Internal Server Error

**Server Error:**

```json
{
  "error": "Failed to create campaign"
}
```

---

## Rate Limits

- **API Key Limits**: 1000 requests per hour per API key
- **Campaign Creation**: 100 campaigns per hour
- **Content Batch Size**: 100 items maximum per request

Rate limits are enforced at the API key level. Monitor usage in the 4.MAN admin panel.

---

## Best Practices

### 1. Batch Content

Send multiple articles in one request instead of individual requests:

```javascript
// ✅ Good - Batch submission
await createCampaign({
  content: articles, // Array of 50 articles
});

// ❌ Bad - Individual submissions
for (const article of articles) {
  await createCampaign({ content: [article] });
}
```

### 2. Use External IDs

Always include `externalId` to link campaigns:

```javascript
{
  externalId: `4min-seo-${yourCampaignId}`,
  // ...
}
```

### 3. Poll Campaign Status

Check campaign progress periodically:

```javascript
async function waitForCompletion(campaignId, maxWaitMs = 300000) {
  const startTime = Date.now();
  
  while (Date.now() - startTime < maxWaitMs) {
    const { campaign, stats } = await getCampaignStatus(campaignId);
    
    if (campaign.status === 'completed') {
      return { campaign, stats };
    }
    
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5s
  }
  
  throw new Error('Timeout waiting for campaign');
}
```

### 4. Handle Errors

Always implement retry logic with exponential backoff:

```javascript
async function apiRequestWithRetry(url, options, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      
      if (response.ok) {
        return await response.json();
      }
      
      if (response.status === 429) {
        // Rate limited - wait and retry
        const retryAfter = parseInt(response.headers.get('Retry-After') || '60');
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        continue;
      }
      
      if (response.status >= 500) {
        // Server error - retry with backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        continue;
      }
      
      // Client error - don't retry
      throw new Error(`API error: ${response.status}`);
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
    }
  }
}
```

---

## Webhooks

For real-time notifications when jobs complete, configure webhooks in the 4.MAN admin panel. See the [Webhook Guide](./webhook-guide.md) for details.

---

## Additional Resources

- [Integration Guide](./integration-guide.md) - Step-by-step setup
- [Webhook Guide](./webhook-guide.md) - Webhook configuration
- [System Overview](./system-overview.md) - Architecture details

---

## Support

For API issues:

1. Check error response messages
2. Verify API key scope and expiration
3. Review request format against examples
4. Contact your system administrator
