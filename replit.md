# 4.MAN - 4 Minute Authority Network

## Overview

4.MAN is an enterprise-grade admin control panel designed to orchestrate high-volume content distribution across a network of 50-100+ publishing engines. The system manages automated content publishing to Telegraph clones, WordPress sites, static sites, GitHub Gists, and paste platforms, with capabilities to handle 300K-750K posts per day across the entire network.

The application serves as a centralized command center where administrators can create campaigns, manage publishing engines, configure domains, monitor publishing jobs, and track performance metrics - all from a single dashboard interface.

## Recent Changes

**November 18, 2025 - RSS/Sitemap/JSON Feed Generation Completed (Task 3)**

Implemented comprehensive feed generation system with sentinel-origin URL normalization:

**Feed Generation System:**
- ✅ 9 production-ready feed endpoints (Campaign/Domain/Global × RSS/Sitemap/JSON)
- ✅ RSS 2.0 feeds with spec-compliant formatting and metadata
- ✅ Sitemap XML with proper timestamps and canonical URLs
- ✅ JSON Feed 1.1 with full spec compliance
- ✅ Dynamic query-based feed generation with defensive validation
- ✅ Proper Content-Type headers for each feed format
- ✅ Graceful handling of empty states

**Sentinel-Origin URL Normalization:**
- ✅ Deterministic parsing strategy using placeholder origin detection
- ✅ Explicit relative path detection (~/,./,../,/,?,#)
- ✅ Bare hostname support (example.com/post → https://example.com/post)
- ✅ Protocol enforcement (http/https only)
- ✅ Automatic https:// upgrade for bare hostnames
- ✅ Base URL resolution for truly relative paths
- ✅ Works with ANY TLD (no allowlists needed)
- ✅ No heuristics or regex patterns
- ✅ Future-proof and maintainable

**Feed API Endpoints:**
- GET /api/feeds/campaigns/:id/rss.xml - RSS 2.0 feed per campaign
- GET /api/feeds/campaigns/:id/sitemap.xml - Sitemap XML per campaign
- GET /api/feeds/campaigns/:id/feed.json - JSON Feed per campaign
- GET /api/feeds/domains/:id/rss.xml - RSS 2.0 feed per domain
- GET /api/feeds/domains/:id/sitemap.xml - Sitemap XML per domain
- GET /api/feeds/domains/:id/feed.json - JSON Feed per domain
- GET /api/feeds/rss.xml - Global RSS 2.0 feed (all campaigns)
- GET /api/feeds/sitemap.xml - Global sitemap (all published URLs)
- GET /api/feeds/feed.json - Global JSON feed (all content)

**URL Normalization Algorithm:**
1. Detect explicitly relative paths → resolve against domain base
2. Try absolute URL parsing → validate http/https protocol
3. Parse with sentinel origin → detect bare hostnames vs relative
4. If origin differs from sentinel → bare hostname → force https://
5. If origin matches sentinel → truly relative → resolve against domain base

**Data Integrity:**
- URL normalization at source (job processor validates before storage)
- Database contains only valid absolute URLs
- 4-layer validation: processor → storage → routes → generators
- Feeds always contain canonical, spec-compliant URLs

**November 18, 2025 - Production-Ready Redis Queue System Completed (Task 2)**

Implemented enterprise-grade Redis-based queue system with extensive production-readiness fixes:

**Core Queue Features:**
- ✅ BullMQ queue with Redis backend for horizontal scaling
- ✅ Worker process with 5 concurrent job processing
- ✅ Auto-enqueue on job creation (single source of truth in storage layer)
- ✅ Rate limiting per engine (hourly and daily limits)
- ✅ Queue management API (enqueue, pause, resume, stats)
- ✅ Campaign bulk publishing endpoint
- ✅ Graceful shutdown handling for workers
- ✅ Comprehensive logging for queue operations
- ✅ Job retry with exponential backoff (3 attempts)
- ✅ Queue event monitoring (completed, failed, progress)

**Production-Readiness Enhancements (13 Critical Fixes):**
1. Singleton connection pool - shared Redis connections prevent connection spam
2. Intelligent queue status caching with TTL and backoff
3. Transaction/enqueue separation - enqueue happens outside DB transaction
4. Error spam elimination - error tracking with configurable log intervals
5. Cache invalidation on Redis errors
6. Proper queue shutdown - resources cleaned and reset to null
7. Runtime regression fix - .disconnect() calls stop BullMQ retries
8. Resource leak prevention - instances reset to null after closing
9. Health gating - worker status checks before enqueue
10. Duplicate enqueue prevention - single source of truth in storage
11. Manual processing endpoint - direct execution without queue
12. Connection recovery - cached connections reset to null after disconnect enabling automatic recovery
13. Horizontal scaling support - removed local worker dependency from enqueue logic

**Horizontal Scaling Architecture:**
- Supports separate API servers (producers) and worker processes (consumers)
- Jobs can be enqueued from API servers without local worker
- Multiple worker processes can consume from shared Redis queue
- Graceful degradation when Redis unavailable - falls back to manual processing
- Automatic recovery after transient Redis outages

**Queue Configuration:**
- Default concurrency: 5 concurrent jobs
- Job retry attempts: 3 with exponential backoff
- Rate limit checking every 10 seconds
- Completed jobs retained for 24 hours
- Failed jobs retained for 7 days
- Job limiter: max 10 jobs per second

**API Endpoints:**
- POST /api/campaigns/:id/publish - Bulk publish all campaign content
- POST /api/publish-jobs/:id/process - Manual processing (bypasses queue)
- GET /api/queue/stats - Queue metrics (waiting, active, completed, failed)
- POST /api/queue/pause - Pause queue processing
- POST /api/queue/resume - Resume queue processing

**November 18, 2025 - Phase 1 MVP Completed**

Phase 1 deliverables successfully implemented and tested:
- ✅ Complete admin dashboard with real-time stats (posts today, active engines, error rate, active campaigns)
- ✅ Engine management system with health tracking and rate limits
- ✅ Domain management with engine assignment
- ✅ Campaign creation and monitoring with progress tracking
- ✅ Content item management with HTML content support
- ✅ Publishing job queue tracking (CRUD operations ready for Phase 2 worker integration)
- ✅ Professional Linear/Vercel aesthetic UI with dark mode support
- ✅ All data models validated with Zod schemas and proper database relations
- ✅ Internal API endpoint for 4-Minute SEO integration
- ✅ End-to-end tests passing for complete admin workflow

**Phase 3 Scope (Future):**
- RSS feed generation for published content
- Automated indexing ping system (Google, Bing)
- Advanced health monitoring automation
- Webhook system for job status notifications
- Redis persistence for production environments
- Queue dashboard UI for real-time monitoring

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React with TypeScript for type-safe component development
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- TanStack Query for server state management and data fetching
- shadcn/ui component library built on Radix UI primitives
- Tailwind CSS for utility-first styling

**Design System:**
- Linear/Vercel dashboard aesthetic prioritizing operational efficiency
- Custom design tokens defined in CSS variables for consistent theming
- Light/dark theme support via ThemeProvider context
- Typography: Inter font family for clean, professional text rendering
- Component styling emphasizes information density and scanability

**State Management:**
- Query client configured with infinite stale time to prevent unnecessary refetches
- Server state synchronized through TanStack Query with manual invalidation on mutations
- Theme state managed via React Context with localStorage persistence
- No global client state management - components fetch data independently

**Routing Structure:**
- Dashboard (`/`) - System overview with key metrics and recent activity
- Engines (`/engines`) - Publishing engine management
- Domains (`/domains`) - Domain assignment and configuration
- Campaigns (`/campaigns`) - Campaign creation and monitoring
- Content (`/content`) - Content item management
- Jobs (`/jobs`) - Publishing job status tracking

### Backend Architecture

**Technology Stack:**
- Node.js with Express framework
- TypeScript for type safety across server code
- Drizzle ORM for database operations
- Neon serverless PostgreSQL via WebSocket connections
- Zod for runtime schema validation
- BullMQ for job queue management with Redis
- ioredis for Redis connections

**Queue System (server/queue/):**
- **config.ts** - Redis connection and queue configuration with rate limiter
- **publish-queue.ts** - BullMQ queue instance with event monitoring
- **worker.ts** - Worker process with concurrent job processing (5 workers)
- Auto-enqueue on job creation for seamless workflow
- Rate limiting prevents exceeding engine hourly/daily limits
- Jobs delayed automatically when rate limits reached
- Graceful shutdown handling for workers
- Job retry with exponential backoff (3 attempts)
- Comprehensive logging for all queue operations

**API Design:**
- RESTful endpoints under `/api` prefix
- CRUD operations for engines, domains, campaigns, content items, and publish jobs
- Queue management endpoints for enqueue, pause, resume, and stats
- Bulk campaign publishing with round-robin engine assignment
- Centralized error handling with descriptive error messages
- Request/response logging middleware for debugging
- JSON body parsing with raw body preservation for webhooks

**Data Layer:**
- Storage abstraction interface (`IStorage`) separating business logic from database implementation
- Transaction support through Drizzle ORM
- Relational queries using Drizzle's relations API
- Schema validation using drizzle-zod for insert operations

**Database Schema:**

*Engines Table:*
- Tracks publishing platforms (Telegraph, WordPress, static sites, GitHub Gists, paste platforms)
- Stores authentication credentials in JSON format
- Rate limiting configuration (per-hour and daily post limits)
- Real-time tracking of posts published today and error counts
- Active/inactive status control

*Domains Table:*
- Domain registry with optional engine assignment
- Support for unassigned domains (flexibility for future automation)
- Active/inactive status per domain

*Campaigns Table:*
- Campaign lifecycle management (pending, running, completed, failed, paused)
- External ID tracking for integration with 4-Minute SEO system
- Progress tracking (total items vs completed items)
- Target URL for campaign objectives

*Content Items Table:*
- HTML content storage with title and slug
- Tag-based organization
- Campaign association via foreign key
- External ID for cross-system reference

*Publish Jobs Table:*
- Job queue management (queued, processing, success, failed)
- Links to engine, content item, and campaign
- Published URL capture for verification
- Error message logging for failed jobs
- Timestamp tracking for job lifecycle

**Relations:**
- Engines → Domains (one-to-many)
- Engines → Publish Jobs (one-to-many)
- Campaigns → Content Items (one-to-many)
- Campaigns → Publish Jobs (one-to-many)
- Content Items → Publish Jobs (one-to-many)

### External Dependencies

**Database:**
- Neon Serverless PostgreSQL - Cloud-hosted database with WebSocket connection support
- Environment variable: `DATABASE_URL` required for connection

**Development Tools:**
- Drizzle Kit for database migrations and schema management
- tsx for TypeScript execution in development
- esbuild for production server bundling

**UI Component Library:**
- Radix UI primitives for accessible, unstyled components
- shadcn/ui configuration with "new-york" style variant
- Component aliases configured for clean imports

**Frontend Libraries:**
- react-hook-form with zod resolver for form validation
- date-fns for date manipulation
- class-variance-authority for component variant management
- embla-carousel-react for carousel functionality

**Build Process:**
- Development: Vite dev server proxying to Express backend
- Production: Vite builds client to `dist/public`, esbuild bundles server to `dist`
- Static assets served from built client directory

**Integration Points:**
- Designed to receive campaign triggers from 4-Minute SEO system via secure API
- Worker layer placeholder for future implementation of high-volume publishing queue
- Dashboard stats endpoint aggregates real-time metrics across all engines

**Configuration:**
- Tailwind configured with custom design tokens and extended color palette
- Path aliases: `@/*` for client code, `@shared/*` for shared types, `@assets/*` for static files
- PostCSS with Tailwind and Autoprefixer
- TypeScript strict mode enabled with ESNext module resolution