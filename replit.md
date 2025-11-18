# 4.MAN - 4 Minute Authority Network

## Overview

4.MAN is an enterprise-grade admin control panel designed to orchestrate high-volume content distribution across a network of 50-100+ publishing engines. The system manages automated content publishing to Telegraph clones, WordPress sites, static sites, GitHub Gists, and paste platforms, with capabilities to handle 300K-750K posts per day across the entire network.

The application serves as a centralized command center where administrators can create campaigns, manage publishing engines, configure domains, monitor publishing jobs, and track performance metrics - all from a single dashboard interface.

## Recent Changes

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

**Critical Fixes Applied:**
- Fixed Zod schema validation to enforce required relational IDs (campaignId for content items, contentItemId for publish jobs)
- Added proper validation to all PATCH endpoints using partial schemas
- Replaced emoji icons with professional Lucide React icons (Server, FileText, Globe, Github, ClipboardList)
- Fixed domain-engine assignment to properly handle null values
- Verified campaign stats update correctly when content items and publish jobs are created/updated

**Phase 2 Scope (Deferred):**
- Redis-based job queue system with Bull or BullMQ
- Worker processes for actual content publishing to engines
- RSS feed generation for published content
- Automated indexing ping system (Google, Bing)
- Advanced rate limiting and health monitoring automation
- Webhook system for job status notifications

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

**API Design:**
- RESTful endpoints under `/api` prefix
- CRUD operations for engines, domains, campaigns, content items, and publish jobs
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