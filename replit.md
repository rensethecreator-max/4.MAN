# 4.MAN - 4 Minute Authority Network

## Overview
4.MAN is an enterprise-grade admin control panel designed for orchestrating high-volume content distribution across a network of 50-100+ publishing engines. It automates content publishing to platforms like Telegraph clones, WordPress, static sites, GitHub Gists, and paste platforms, capable of handling 300K-750K posts per day. The system provides a centralized dashboard for administrators to create campaigns, manage publishing engines, configure domains, monitor jobs, and track performance, aiming to streamline content distribution and improve operational efficiency.

**Phase 1 (Complete)**: 5 production-ready publishers with real API integrations (Telegraph, WordPress, GitHub Gist, Pastebin, Netlify), comprehensive feed generation (RSS, Sitemap, JSON), and automated IndexNow indexing system.

**Phase 2 (Complete)**: Fleet management capabilities including bulk engine import, engine cloning, bulk domain assignment, fleet health dashboard with performance analytics, and comprehensive batch operations for engines/domains.

**Phase 3 (Complete)**: Safety engine with risk scoring system, content safety validation (7 check types), publishing pattern analysis for detecting suspicious behavior, RSS pinger integration (Pingomatic/Google/Bing), and advanced indexing strategies with staggered submissions and intelligent queuing.

**Phase 5 (Complete)**: Admin authentication and external API integration with Replit Auth (Google/GitHub/email login), complete route protection, API key management with SHA-256 hashed storage, four external API endpoints for 4 Minute SEO integration, whitelist-based DTO sanitization layer preventing credential leakage, comprehensive webhook system with HMAC-SHA256 signatures, durable retry mechanism with background poller (60s interval), race condition prevention, and exponential backoff.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with **React** and **TypeScript**, using **Vite** for tooling, **Wouter** for routing, and **TanStack Query** for server state management. The design adheres to a **Linear/Vercel dashboard aesthetic** for operational efficiency, leveraging **shadcn/ui** (built on Radix UI) and **Tailwind CSS** for styling. The theming supports light/dark modes with custom CSS variables and uses the Inter font. State management prioritizes server state via TanStack Query with minimal global client state.

**Routing Structure:**
- `/` (Landing page with login)
- `/dashboard` (Main dashboard - auth protected)
- `/engines` (Engine management with bulk import, cloning, batch operations - auth protected)
- `/domains` (Domain configuration with bulk assignment - auth protected)
- `/campaigns` (Campaign management - auth protected)
- `/content` (Content item management with safety checks - auth protected)
- `/jobs` (Publishing job status with RSS ping tracking - auth protected)
- `/fleet-health` (Fleet performance analytics and monitoring - auth protected)
- `/safety-checks` (Content safety validation history - auth protected)
- `/patterns` (Publishing pattern analysis and anomaly detection - auth protected)
- `/rss-pings` (RSS pinger history and statistics - auth protected)
- `/indexing` (IndexNow configuration and queue management - auth protected)
- `/api-keys` (API key management for external integrations - auth protected)
- `/webhooks` (Webhook configuration and delivery log viewer - auth protected)
- `/api-docs` (Interactive API documentation with code examples - auth protected)

### Backend Architecture
The backend uses **Node.js** with **Express** and **TypeScript**. **Drizzle ORM** manages database interactions with **Neon serverless PostgreSQL**. **Zod** handles schema validation, and **BullMQ** with **Redis** manages job queues.

**Queue System:**
A robust Redis-based queue system handles publishing jobs. It features:
- **BullMQ** for scalable job processing.
- **Worker processes** with 5 concurrent job processing.
- **Auto-enqueue** on job creation.
- **Rate limiting** per engine (hourly and daily).
- **Graceful shutdown** and **job retry** with exponential backoff.
- Support for **horizontal scaling** with separate API servers (producers) and worker processes (consumers).

**API Design:**
RESTful endpoints under `/api` provide CRUD operations for core entities (engines, domains, campaigns, content, publish jobs) and queue management. It includes endpoints for bulk campaign publishing with round-robin engine assignment, centralized error handling, and request/response logging.

**Data Layer:**
An `IStorage` interface abstracts database logic. It supports transactions via Drizzle ORM and uses Drizzle's relations API for relational queries. All insert operations are validated with drizzle-zod schemas.

**Database Schema:**

*Core Tables:*
- **Engines:** Tracks publishing platforms, credentials, rate limits, status, and risk scores.
- **Domains:** Manages domain assignments to engines with risk scores.
- **Campaigns:** Controls campaign lifecycle, progress tracking, and external IDs.
- **Content Items:** Stores HTML content, titles, slugs, and campaign associations.
- **Publish Jobs:** Manages job status (queued, processing, success, failed), links to engines, content, campaigns, and tracks published URLs and errors.

*Safety & Analytics Tables:*
- **Safety Checks:** Stores content validation results with check types, severity levels, and detailed issue reports.
- **Publishing Patterns:** Tracks timing patterns per engine/campaign with anomaly scoring and pattern type classification.
- **Risk Scores:** Automatically calculated for engines and domains based on failure rates, velocity, and consecutive failures.

*Indexing & SEO Tables:*
- **Indexing Submissions:** Tracks IndexNow submissions with service, status, and response data.
- **Indexing Configs:** Stores advanced indexing configuration (strategy, batch size, delays, retry settings).
- **Pending Index URLs:** Queue for staggered/batched IndexNow submissions.
- **RSS Pings:** Logs RSS pinger submissions to Pingomatic, Google, and Bing with success tracking.

*Authentication & Security Tables:*
- **Sessions:** Replit Auth session storage with expiration tracking.
- **Users:** Admin user profiles with email, names, profile images, and timestamps.
- **API Keys:** External integration keys with SHA-256 hashed storage, scopes, expiration (ISO 8601), revocation status, and usage tracking.

**Relations:** All tables are interconnected via foreign keys to ensure data integrity and enable comprehensive analytics across the publishing pipeline.

### Core Features

**Phase 1 - Publishing Infrastructure:**
- **5 Production Publishers:** Telegraph (HTML conversion with inline images), WordPress (REST API), GitHub Gist (HTML gists), Pastebin (HTML pastes), Netlify (ZIP deployment). All with optional field handling and comprehensive error recovery.
- **Feed Generation System:** 9 production-ready feed endpoints (Campaign/Domain/Global for RSS, Sitemap, JSON) with dynamic querying, defensive validation, and URL normalization.
- **IndexNow Automated Indexing:** Auto-indexing triggers on successful publishing with retry logic, manual/bulk submission endpoints, and comprehensive tracking.

**Phase 2 - Fleet Management:**
- **Bulk Engine Import:** JSON upload for creating multiple engines at once with validation and transaction support.
- **Engine Cloning:** Duplicate existing engine configurations with new credentials requirement.
- **Bulk Domain Assignment:** Assign multiple domains to engines in one operation with domain validation.
- **Fleet Health Dashboard:** Real-time analytics showing engine stats, performance by platform, top performers, problem engines, and rate limit monitoring.
- **Batch Operations:** Multi-select UI for engines and domains with bulk enable/pause/disable/delete/reassign capabilities.

**Phase 3 - Safety Engine:**
- **Risk Scoring System:** Automatic risk score calculation (0-100) for engines and domains based on failure rates, publishing velocity, and consecutive failures. Auto-updates after each publish job.
- **Content Safety Checks:** 7 validation types including duplicate detection, spam detection, malicious URLs, suspicious capitalization, keyword stuffing, content length validation, and policy violations. Severity-based scoring (low/medium/high).
- **Publishing Pattern Analysis:** Detects burst patterns (5+ posts in 5 min), suspicious timing (exact intervals, same time patterns), nighttime/weekend activity. Provides recommendations for safer publishing schedules.
- **RSS Pinger Integration:** Automatic XML-RPC pinging to Pingomatic, Google Blog Search, and Bing Webmaster after successful publishes. Fire-and-forget pattern with per-engine configuration.
- **Advanced Indexing Strategies:** Three strategies (immediate, staggered, batched) with configurable batch sizes (1-1000 URLs), random delays (5-30s), persistent queue with background processor (5-minute intervals), and retry logic with exponential backoff.

**Phase 5 - Authentication & External API (COMPLETE):**
- **Replit Auth Integration:** Google, GitHub, and email authentication for admin access. Session-based auth with 30-day TTL, secure httpOnly cookies, and dynamic callback URLs for dev/production environments.
- **Route Protection:** All 70+ administrative routes protected with isAuthenticated middleware. UI components (sidebar, header, chat) only render when authenticated. Logout clears TanStack Query cache.
- **API Key Management:** SHA-256 hashed storage for API keys, ISO 8601 datetime validation for expiration, revocation tracking, and usage monitoring. Admin UI for creating/managing keys with copy-to-clipboard functionality.
- **External API Endpoints:** Four production-ready endpoints for 4 Minute SEO integration with requireApiKey middleware:
  - POST /api/external/campaigns - Create campaign with bulk content and auto-publish
  - POST /api/external/campaigns/:id/content - Add content to existing campaign
  - GET /api/external/campaigns/:id/status - Campaign progress and statistics
  - GET /api/external/jobs/:id - Individual job status and published URL
- **Whitelist-Based DTO Sanitization:** Centralized security layer (server/dto/external.ts) with explicit field whitelists prevents credential leakage through external APIs. ContentItem htmlBody → content mapping, PublishJob limited to 11 safe fields, Engine limited to 5 safe fields (excludes authJson, baseUrl, rate limits).
- **Production Webhook System:** Complete webhook delivery infrastructure with HMAC-SHA256 signature verification, durable retry mechanism (in-memory setTimeout + database poller), exponential backoff, race condition prevention, and comprehensive delivery logging. Supports 4 event types (job.completed, job.failed, campaign.completed, campaign.failed) with configurable retry settings and timeout handling.

## Documentation

Comprehensive integration documentation for 4 Minute SEO and external systems:

- **[Integration Guide](docs/integration-guide.md)** - Step-by-step setup instructions for integrating 4 Minute SEO with 4.MAN, including API key generation, webhook configuration, and usage examples
- **[API Reference](docs/api-reference.md)** - Complete external API documentation with all endpoints, request/response schemas, and code examples in cURL, JavaScript, and Python
- **[Webhook Guide](docs/webhook-guide.md)** - Webhook configuration, HMAC signature verification examples (Node.js, Python, PHP, Ruby), event handling, and troubleshooting
- **[System Overview](docs/system-overview.md)** - High-level architecture explanation covering the 4 Minute SEO + 4.MAN integration flow, publishing platforms, safety features, and scalability

## External Dependencies

**Database:**
- **Neon Serverless PostgreSQL:** Primary cloud-hosted database, connected via `DATABASE_URL`.

**Queue & Caching:**
- **Redis:** Used by BullMQ for job queue management and caching.

**Development Tools:**
- **Drizzle Kit:** For database migrations and schema management.
- **tsx:** For TypeScript execution in development.
- **esbuild:** For production server bundling.

**UI Component Libraries:**
- **Radix UI:** Provides accessible, unstyled components.
- **shadcn/ui:** Configured with "new-york" style for UI components.

**Frontend Libraries:**
- **react-hook-form** with **zod resolver:** For form validation.
- **date-fns:** For date manipulation.
- **class-variance-authority:** For component variant management.
- **embla-carousel-react:** For carousel functionality.

**Build Process:**
- **Vite:** For frontend development and production builds.
- **PostCSS** with **Tailwind** and **Autoprefixer:** For CSS processing.

**Integration Points:**
- Designed to integrate with a **4-Minute SEO system** for campaign triggers via API.