# 4.MAN - 4 Minute Authority Network

## Overview
4.MAN is an enterprise-grade admin control panel designed for orchestrating high-volume content distribution across a network of 50-100+ publishing engines. It automates content publishing to platforms like Telegraph clones, WordPress, static sites, GitHub Gists, and paste platforms, capable of handling 300K-750K posts per day. The system provides a centralized dashboard for administrators to create campaigns, manage publishing engines, configure domains, monitor jobs, and track performance, aiming to streamline content distribution and improve operational efficiency. Key capabilities include comprehensive feed generation (RSS, Sitemap, JSON) and an automated IndexNow indexing system for improved search engine visibility.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with **React** and **TypeScript**, using **Vite** for tooling, **Wouter** for routing, and **TanStack Query** for server state management. The design adheres to a **Linear/Vercel dashboard aesthetic** for operational efficiency, leveraging **shadcn/ui** (built on Radix UI) and **Tailwind CSS** for styling. The theming supports light/dark modes with custom CSS variables and uses the Inter font. State management prioritizes server state via TanStack Query with minimal global client state.

**Routing Structure:**
- `/` (Dashboard)
- `/engines` (Engine management)
- `/domains` (Domain configuration)
- `/campaigns` (Campaign management)
- `/content` (Content item management)
- `/jobs` (Publishing job status)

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
- **Engines:** Tracks publishing platforms, credentials, rate limits, and status.
- **Domains:** Manages domain assignments to engines.
- **Campaigns:** Controls campaign lifecycle, progress tracking, and external IDs.
- **Content Items:** Stores HTML content, titles, slugs, and campaign associations.
- **Publish Jobs:** Manages job status (queued, processing, success, failed), links to engines, content, campaigns, and tracks published URLs and errors.

**Relations:** Engines, Domains, Campaigns, Content Items, and Publish Jobs are interconnected via foreign keys to ensure data integrity.

### Core Features
- **Feed Generation System:** Provides 9 production-ready feed endpoints (Campaign/Domain/Global for RSS, Sitemap, JSON) with dynamic querying, defensive validation, and proper URL normalization.
- **IndexNow Automated Indexing System:** Implements automated indexing with a centralized configuration and comprehensive API. It includes an `indexing_submissions` table for tracking, an IndexNow client with retry logic, auto-indexing triggers on successful publishing, and API routes for manual and bulk submissions.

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