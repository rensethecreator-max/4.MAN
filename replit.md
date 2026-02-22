# 4.MAN - 4 Minute Authority Network

## Overview
4.MAN is an enterprise-grade admin control panel designed for orchestrating high-volume content distribution across a network of 50-100+ publishing engines. It automates content publishing to platforms like Telegraph clones, WordPress, static sites, GitHub Gists, and paste platforms, capable of handling 300K-750K posts per day. The system provides a centralized dashboard for administrators to create campaigns, manage publishing engines, configure domains, monitor jobs, and track performance, aiming to streamline content distribution and improve operational efficiency. Key capabilities include:

- **Publishing Infrastructure:** Integrates with 5 production-ready publishers (Telegraph, WordPress, GitHub Gist, Pastebin, Netlify), generates comprehensive feeds (RSS, Sitemap, JSON), and features automated IndexNow indexing.
- **Fleet Management:** Provides tools for bulk engine import, cloning, domain assignment, and a fleet health dashboard with analytics and batch operations.
- **Safety Engine:** Implements a risk scoring system, 7 types of content safety validation, publishing pattern analysis for anomaly detection, RSS pinger integration, and advanced indexing strategies.
- **Authentication & External API:** Includes admin authentication via Replit Auth, comprehensive route protection, API key management, and robust webhook system with retry mechanisms for external integrations.
- **User Onboarding:** Features an interactive 9-step onboarding wizard, progress tracking, and an onboarding checklist dashboard.
- **Distribution Templates:** Pre-built strategy presets (All Telegraph, Aggressive, Balanced, Stealth, WordPress Heavy) for controlling platform distribution ratios. Campaigns can use templates for smart engine assignment based on platform allocation percentages.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React and TypeScript, using Vite for tooling, Wouter for routing, and TanStack Query for server state management. It adheres to a Linear/Vercel dashboard aesthetic, leveraging shadcn/ui (built on Radix UI) and Tailwind CSS for styling. Theming supports light/dark modes with custom CSS variables and uses the Inter font. State management prioritizes server state via TanStack Query.

**Key Frontend Routes:**
- `/`: Landing page with login.
- `/dashboard`: Main dashboard.
- `/engines`: Engine management.
- `/domains`: Domain configuration.
- `/campaigns`: Campaign management.
- `/content`: Content item management.
- `/jobs`: Publishing job status.
- `/fleet-health`: Fleet performance analytics.
- `/safety-checks`: Content safety validation history.
- `/patterns`: Publishing pattern analysis.
- `/rss-pings`: RSS pinger history.
- `/indexing`: IndexNow configuration.
- `/distribution`: Distribution strategy templates.
- `/api-keys`: API key management.
- `/webhooks`: Webhook configuration.
- `/api-docs`: Interactive API documentation.

### Backend Architecture
The backend uses Node.js with Express and TypeScript. Drizzle ORM manages interactions with Neon serverless PostgreSQL. Zod handles schema validation, and BullMQ with Redis manages job queues.

**Queue System:** A Redis-based BullMQ queue system handles publishing jobs with worker processes, auto-enqueueing, rate limiting, graceful shutdown, job retry with exponential backoff, and horizontal scaling support.

**API Design:** RESTful endpoints under `/api` provide CRUD operations for core entities and queue management, including bulk campaign publishing, centralized error handling, and request/response logging.

**Data Layer:** An `IStorage` interface abstracts database logic, supporting transactions and relational queries via Drizzle ORM. All insert operations are validated with drizzle-zod schemas.

**Database Schema Overview:**
- **Core Entities:** Engines, Domains, Campaigns, Content Items, Publish Jobs.
- **Safety & Analytics:** Safety Checks, Publishing Patterns, Risk Scores.
- **Indexing & SEO:** Indexing Submissions, Indexing Configs, Pending Index URLs, RSS Pings.
- **Authentication & Security:** Sessions, Users, API Keys.
All tables are interconnected via foreign keys.

### Core Features
- **Publishing Platforms:** Support for Telegraph, WordPress, GitHub Gist, Pastebin, and Netlify with robust error handling.
- **Feed Generation:** Dynamic RSS, Sitemap, and JSON feeds at campaign, domain, and global levels.
- **IndexNow Integration:** Automated and configurable IndexNow submissions with retry logic and various strategies (immediate, staggered, batched).
- **Fleet Management:** Bulk import/cloning of engines, bulk domain assignment, and a comprehensive fleet health dashboard with batch operations.
- **Content Safety:** Risk scoring for engines/domains, 7 types of content validation (duplicates, spam, malicious URLs, etc.), and publishing pattern analysis.
- **Auth & Security:** Replit Auth integration (Google/GitHub/email), full route protection, SHA-256 hashed API key management, and a whitelist-based DTO sanitization layer.
- **Webhooks:** Production-ready webhook system with HMAC-SHA256 verification, durable retry, exponential backoff, and comprehensive logging for 4 event types.
- **Onboarding:** Interactive 9-step wizard, progress tracking, and an onboarding checklist to guide new users.

## External Dependencies

**Database:**
- **Neon Serverless PostgreSQL:** Primary cloud-hosted database.

**Queue & Caching:**
- **Redis:** Used by BullMQ for job queue management and caching.

**UI Component Libraries:**
- **Radix UI:** Provides accessible, unstyled components.
- **shadcn/ui:** Configured with "new-york" style for UI components.

**Build Process:**
- **Vite:** For frontend development and production builds.
- **PostCSS** with **Tailwind** and **Autoprefixer:** For CSS processing.

**Integration Points:**
- **4-Minute SEO system:** Designed for API-based integration for campaign triggers.