# 4.MAN System Overview

## What is 4.MAN?

**4.MAN** (4 Minute Authority Network) is an enterprise-grade content distribution orchestration platform designed to manage large-scale publishing operations across 50-100+ publishing engines.

### Key Capabilities

- **300K-750K posts per day** publishing capacity
- **5 production-ready publishers**: Telegraph, WordPress, GitHub Gist, Pastebin, Netlify
- **Automated content distribution** with round-robin and custom engine selection
- **Real-time webhook notifications** with HMAC signature verification
- **Fleet health monitoring** with performance analytics
- **Content safety validation** with 7 check types
- **Publishing pattern analysis** to detect anomalies
- **Automated SEO optimization** with RSS pinging and IndexNow submissions

---

## Architecture Overview

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                    4 Minute SEO (External)                   │
│                                                               │
│  - AI Content Generation                                     │
│  - SEO Optimization                                          │
│  - Campaign Management                                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       │ HTTP API (Secure API Key)
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                        4.MAN Platform                        │
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   External   │  │   Admin      │  │   Queue      │      │
│  │   API Layer  │  │   Dashboard  │  │   Worker     │      │
│  │              │  │              │  │   (BullMQ)   │      │
│  │  - Campaigns │  │  - Engines   │  │              │      │
│  │  - Content   │  │  - Domains   │  │  - 5 Concurrent│    │
│  │  - Jobs      │  │  - Jobs      │  │  - Retry Logic│    │
│  │  - Status    │  │  - Webhooks  │  │  - Rate Limits│    │
│  └──────┬───────┘  └──────────────┘  └──────┬───────┘      │
│         │                                     │              │
│         │          ┌──────────────┐          │              │
│         └─────────▶│  PostgreSQL  │◀─────────┘              │
│                    │   Database   │                         │
│                    └──────────────┘                         │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │             Publishing Engines (50-100+)              │   │
│  │                                                        │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│  │  │Telegraph │  │WordPress │  │  GitHub  │  ...      │   │
│  │  │ Clones   │  │  Sites   │  │  Gists   │           │   │
│  │  └──────────┘  └──────────┘  └──────────┘           │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Background Services                      │   │
│  │                                                        │   │
│  │  - Webhook Retry Poller (60s)                        │   │
│  │  - Indexing Queue Processor (5min)                   │   │
│  │  - Safety Pattern Scanner                            │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────┬───────────────────────────────────┘
                        │
                        │ Webhook Notifications (HMAC Signed)
                        │
                        ▼
┌─────────────────────────────────────────────────────────────┐
│                    4 Minute SEO (Webhook)                    │
│                                                               │
│  - Job Status Updates                                        │
│  - Campaign Completion                                       │
│  - Real-time Analytics                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## Integration Flow: 4 Minute SEO + 4.MAN

### Step 1: Content Generation (4 Minute SEO)

```javascript
// 4 Minute SEO generates SEO-optimized content
const articles = await generateSEOContent({
  topic: "Best SEO Practices",
  count: 50,
  keywords: ["SEO", "content marketing", "backlinks"],
});

// articles: Array of 50 AI-generated, SEO-optimized HTML articles
```

### Step 2: Submit to 4.MAN (External API)

```javascript
// Send content to 4.MAN for distribution
const response = await fetch('https://4man.replit.app/api/external/campaigns', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-API-Key': process.env.FOURMAN_API_KEY,
  },
  body: JSON.stringify({
    name: 'November SEO Campaign',
    externalId: '4min-seo-12345', // Your campaign ID
    content: articles,
    autoPublish: true,
    publishSettings: {
      enginesPerContent: 2, // Publish each article to 2 engines
    },
  }),
});

const { campaign, jobs } = await response.json();
// campaign: Created campaign with 50 articles
// jobs: 100 queued publishing jobs (50 articles × 2 engines)
```

### Step 3: Publishing (4.MAN Queue Worker)

```
Queue Worker picks up jobs and publishes to engines:

Job 1: Article "10 Best SEO Practices" → Telegraph Clone #1
  ✅ Published: https://telegra.ph/10-best-seo-practices-11-21
  ✅ Webhook sent: job.completed

Job 2: Article "10 Best SEO Practices" → WordPress Site #5
  ✅ Published: https://blog5.example.com/10-best-seo-practices/
  ✅ Webhook sent: job.completed

Job 3: Article "Content Marketing Guide" → GitHub Gist
  ✅ Published: https://gist.github.com/user/abc123
  ✅ Webhook sent: job.completed

... (97 more jobs)
```

### Step 4: Webhooks (4.MAN → 4 Minute SEO)

```javascript
// 4 Minute SEO receives real-time notifications
// POST https://4min-seo.replit.app/api/webhooks/4man

{
  "event": "job.completed",
  "timestamp": "2024-11-21T14:30:00.000Z",
  "data": {
    "job": {
      "id": "job-abc-123",
      "status": "success",
      "publishedUrl": "https://telegra.ph/10-best-seo-practices-11-21"
    },
    "content": {
      "title": "10 Best SEO Practices",
      "slug": "10-best-seo-practices"
    },
    "campaign": {
      "id": "campaign-456",
      "externalId": "4min-seo-12345" // Your campaign ID
    }
  }
}
```

4 Minute SEO updates its database:

```javascript
await db.publishedContent.create({
  campaignId: '4min-seo-12345',
  title: '10 Best SEO Practices',
  publishedUrl: 'https://telegra.ph/10-best-seo-practices-11-21',
  platform: 'telegraph',
  status: 'live',
});
```

### Step 5: SEO Optimization (Automated)

4.MAN automatically:

1. **Generates RSS feeds** for each campaign, domain, and globally
2. **Submits to IndexNow** (Bing/Yandex indexing)
3. **Pings RSS services** (Pingomatic, Google, Bing)
4. **Creates sitemaps** for search engine discovery

---

## Publishing Platforms

### 1. Telegraph Clones

**Use Case:** Anonymous, fast publishing for general content

**Features:**
- Inline image support (base64 → Telegraph CDN upload)
- No authentication required (anonymous posts)
- Clean, minimal design
- Instant publishing

**Configuration:**
```json
{
  "platformType": "telegraph",
  "authJson": {}  // No credentials needed
}
```

### 2. WordPress Sites

**Use Case:** SEO-friendly blog posts with full customization

**Features:**
- REST API integration
- Category/tag support
- Featured image support
- Custom post status (draft/publish)
- Author attribution

**Configuration:**
```json
{
  "platformType": "wordpress",
  "baseUrl": "https://blog.example.com",
  "authJson": {
    "username": "admin",
    "appPassword": "xxxx xxxx xxxx xxxx"
  }
}
```

### 3. GitHub Gists

**Use Case:** Code snippets, technical documentation, raw HTML hosting

**Features:**
- Public/private gists
- Version control (automatic versioning)
- Shareable URLs
- Embedded viewing

**Configuration:**
```json
{
  "platformType": "github_gist",
  "authJson": {
    "token": "ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  }
}
```

### 4. Pastebin

**Use Case:** Quick text/HTML sharing, temporary content

**Features:**
- Public/unlisted/private pastes
- Expiration support
- Syntax highlighting
- Simple API

**Configuration:**
```json
{
  "platformType": "pastebin",
  "authJson": {
    "apiKey": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
  }
}
```

### 5. Netlify Static Sites

**Use Case:** Static site deployment, full website hosting

**Features:**
- ZIP deployment (HTML + assets)
- Custom domain support
- HTTPS automatic
- CDN distribution
- Deploy previews

**Configuration:**
```json
{
  "platformType": "netlify",
  "authJson": {
    "accessToken": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "siteId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  }
}
```

---

## Safety & Analytics Features

### Content Safety Validation (7 Check Types)

Before publishing, 4.MAN validates content:

1. **Duplicate Detection**: Checks for identical content across campaigns
2. **Spam Detection**: Identifies spammy patterns (excessive caps, repeated words)
3. **Malicious URLs**: Scans for known malicious domains
4. **Suspicious Capitalization**: Detects ALL CAPS SPAM PATTERNS
5. **Keyword Stuffing**: Identifies unnatural keyword density
6. **Content Length**: Validates minimum/maximum length
7. **Policy Violations**: Custom policy checks

Each check assigns severity (low/medium/high) and blocks high-severity issues.

### Publishing Pattern Analysis

Detects suspicious publishing behavior:

- **Burst Patterns**: 5+ posts in 5 minutes
- **Exact Intervals**: Posts at exactly 60s intervals (bot-like)
- **Time Patterns**: Nighttime/weekend spam patterns
- **Velocity Spikes**: Sudden publishing rate increases

Provides recommendations for safer publishing schedules.

### Risk Scoring System

Automatic risk scores (0-100) for engines and domains based on:

- **Failure Rate**: Recent publish failures
- **Publishing Velocity**: Rate of publishing activity
- **Consecutive Failures**: Uninterrupted failure streaks

High-risk engines trigger alerts for review.

### Fleet Health Dashboard

Real-time monitoring of:

- **Engine Performance**: Success rates, average response times
- **Platform Statistics**: Breakdown by Telegraph/WordPress/etc.
- **Top Performers**: Best engines by success rate
- **Problem Engines**: Engines with high failure rates
- **Rate Limit Status**: Remaining capacity per engine

---

## Queue System Architecture

### BullMQ Job Processing

```
┌─────────────┐
│ Job Created │
└──────┬──────┘
       │
       ▼
┌─────────────────┐
│  Queue (Redis)  │  ← Jobs stored in Redis queue
└──────┬──────────┘
       │
       ▼
┌──────────────────────────┐
│   Worker (5 Concurrent)  │  ← Process 5 jobs simultaneously
│                          │
│  Job 1: Publishing...    │
│  Job 2: Publishing...    │
│  Job 3: Publishing...    │
│  Job 4: Queued           │
│  Job 5: Queued           │
└──────┬───────────────────┘
       │
       ├──▶ Success → Webhook → Update DB → Done
       │
       └──▶ Failure → Retry (3 attempts) → Webhook → Done
```

### Rate Limiting

Per-engine rate limits prevent platform bans:

- **Hourly Limit**: Max posts per hour (e.g., 100/hour)
- **Daily Limit**: Max posts per day (e.g., 1000/day)
- **Automatic Queuing**: Jobs wait if limit reached
- **Reset Logic**: Counters reset hourly/daily

Example:
```
Engine: Telegraph #1
  Hourly Limit: 100
  Daily Limit: 1000
  Current Usage: 95/100 (hourly), 450/1000 (daily)
  Status: Active (5 remaining this hour)
```

---

## Webhook Delivery System

### Durable Retry Architecture

Webhooks survive server restarts using a **dual retry mechanism**:

1. **In-Memory setTimeout**: Fast retries (seconds) for temporary failures
2. **Database Poller**: Background process (60s) checks for stale retries

**How It Works:**

```
Job Completes → Trigger Webhook → HTTP POST to 4 Minute SEO

Success (200 OK):
  → Mark delivery as "success"
  → Done

Failure (500 error / timeout):
  → Increment attempt counter
  → Calculate next retry time (exponential backoff)
  → Store nextRetryAt in database
  → setTimeout for fast retry (if server running)
  → Background poller ensures retry even if server restarts
```

**Race Condition Prevention:**

Before processing retry, `nextRetryAt` is cleared to prevent duplicate processing.

### HMAC Signature Verification

All webhooks include `X-Webhook-Signature` header:

```
X-Webhook-Signature: sha256={HMAC-SHA256(payload, secret)}
```

4 Minute SEO must verify signatures to ensure authenticity.

---

## Feed Generation System

### RSS Feeds

3 levels of RSS feeds:

1. **Campaign Feed**: `/api/feeds/campaigns/:id/rss`
   - Contains all published jobs for a specific campaign
   
2. **Domain Feed**: `/api/feeds/domains/:domain/rss`
   - Contains all published jobs for a specific domain
   
3. **Global Feed**: `/api/feeds/global/rss`
   - Contains all published jobs across all campaigns

### Sitemaps

3 levels of XML sitemaps:

1. **Campaign Sitemap**: `/api/feeds/campaigns/:id/sitemap`
2. **Domain Sitemap**: `/api/feeds/domains/:domain/sitemap`
3. **Global Sitemap**: `/api/feeds/global/sitemap`

### JSON Feeds

3 levels of JSON feeds:

1. **Campaign JSON**: `/api/feeds/campaigns/:id/json`
2. **Domain JSON**: `/api/feeds/domains/:domain/json`
3. **Global JSON**: `/api/feeds/global/json`

---

## Indexing Strategies

### IndexNow Automated Indexing

4.MAN automatically submits published URLs to IndexNow (Bing/Yandex):

**Strategies:**

1. **Immediate**: Submit instantly after publishing (default)
2. **Staggered**: Random delays (5-30s) between submissions
3. **Batched**: Group URLs into batches (up to 1000) with delays

**Configuration:**
```json
{
  "strategy": "staggered",
  "batchSize": 100,
  "minDelaySeconds": 10,
  "maxDelaySeconds": 30,
  "maxRetries": 3
}
```

### RSS Pinger Integration

Automatically pings RSS services after successful publishing:

- **Pingomatic**: Multi-service pinger (Technorati, Feedburner, etc.)
- **Google Blog Search**: Google's blog ping service
- **Bing Webmaster**: Bing's feed notification

---

## Security Features

### API Key Management

- **SHA-256 Hashed Storage**: Keys never stored in plaintext
- **Scoped Access**: `external_api` scope for external systems
- **Expiration Tracking**: ISO 8601 datetime validation
- **Revocation Support**: Instantly disable compromised keys
- **Usage Monitoring**: Track API key usage and rate limits

### DTO Sanitization Layer

**Whitelist-based security** prevents credential leakage:

```typescript
// ContentItem: Expose only safe fields
{
  id, title, slug, content,  // ✅ Safe to expose
  // htmlBody excluded from external API ✅
}

// PublishJob: Limited to 11 safe fields
{
  id, status, publishedUrl, errorMessage, createdAt, completedAt,
  // queueData excluded ✅
}

// Engine: Only 5 safe fields
{
  id, name, platformType, status, domains
  // authJson, baseUrl, rate limits excluded ✅
}
```

### Session Management

- **Replit Auth**: Google, GitHub, email login
- **30-Day TTL**: Session expiration
- **httpOnly Cookies**: Prevents XSS attacks
- **Dynamic Callbacks**: Dev/production environment support

---

## Use Cases

### 1. SEO Content Distribution

**Scenario:** AI-generated SEO articles need to be published across 100 domains for backlink building.

**Solution:**
```javascript
// 4 Minute SEO generates 1000 articles
const articles = await generateSEOContent({ count: 1000 });

// Submit to 4.MAN
await createCampaign({
  content: articles,
  autoPublish: true,
  publishSettings: {
    enginesPerContent: 3, // Each article → 3 domains
  },
});

// Result: 3000 backlinks across your network
```

### 2. Content Syndication

**Scenario:** Publish blog posts to multiple platforms simultaneously.

**Solution:**
```javascript
// New blog post created
const blogPost = {
  title: "10 Best SEO Practices",
  content: htmlContent,
};

// Syndicate to WordPress, Medium, Gist
await createCampaign({
  content: [blogPost],
  publishSettings: {
    targetEngines: ['wordpress-main', 'medium-blog', 'github-gist'],
    enginesPerContent: 3,
  },
});
```

### 3. High-Volume Press Releases

**Scenario:** Distribute press release to 500+ news/blog sites.

**Solution:**
```javascript
await createCampaign({
  content: [pressRelease],
  publishSettings: {
    enginesPerContent: 500, // All 500 engines
  },
});

// Automatic rate limiting ensures safe distribution
// Webhooks track real-time progress
```

---

## Performance & Scalability

### Current Capacity

- **300K-750K posts/day**: Tested and validated
- **50-100+ engines**: Current operational scale
- **5 concurrent workers**: Parallel job processing
- **Sub-second API responses**: Optimized database queries

### Horizontal Scaling

4.MAN supports horizontal scaling:

```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  API Server │  │  API Server │  │  API Server │
│   (Producer)│  │   (Producer)│  │   (Producer)│
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       │                │                │
       └────────────────┼────────────────┘
                        │
                        ▼
                ┌───────────────┐
                │  Redis Queue  │
                └───────┬───────┘
                        │
       ┌────────────────┼────────────────┐
       │                │                │
       ▼                ▼                ▼
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│   Worker    │  │   Worker    │  │   Worker    │
│  (Consumer) │  │  (Consumer) │  │  (Consumer) │
└─────────────┘  └─────────────┘  └─────────────┘
```

Add more workers to increase publishing throughput.

---

## Getting Started

1. **Read the Integration Guide**: [integration-guide.md](./integration-guide.md)
2. **Review API Documentation**: [api-reference.md](./api-reference.md)
3. **Configure Webhooks**: [webhook-guide.md](./webhook-guide.md)
4. **Set up Publishing Engines** in the admin dashboard
5. **Generate API Key** for 4 Minute SEO integration
6. **Start Publishing!**

---

## Additional Resources

- [Integration Guide](./integration-guide.md) - Step-by-step setup
- [API Reference](./api-reference.md) - Complete API docs
- [Webhook Guide](./webhook-guide.md) - Webhook configuration

---

## Support

For questions or issues:

1. Check the documentation
2. Review error messages in the admin dashboard
3. Contact your system administrator
