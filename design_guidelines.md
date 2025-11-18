# 4.MAN Design Guidelines

## Design Approach

**System**: Linear/Vercel Dashboard aesthetic - Clean, data-focused admin interface optimizing for operational efficiency and information density.

**Rationale**: This is an enterprise-grade admin tool managing complex publishing operations across 50-100+ engines. The design must prioritize clarity, scanability, and rapid decision-making over visual flourish.

**Key Principles**:
- Information hierarchy over decoration
- Efficient space utilization for data density
- Instant status recognition through visual patterns
- Professional, trustworthy operational control center aesthetic

---

## Typography

- **Headings**: Inter or SF Pro Display
  - Dashboard title: text-2xl font-semibold
  - Section headers: text-lg font-semibold
  - Card titles: text-base font-medium
  - Metric labels: text-sm font-medium uppercase tracking-wide

- **Body/Data**: Inter or SF Pro Text
  - Primary data: text-sm font-normal
  - Secondary info: text-xs
  - Monospace for IDs/URLs: font-mono text-xs

---

## Layout System

**Spacing Primitives**: Tailwind units of 2, 4, 6, 8, 12, 16
- Component padding: p-6
- Card spacing: space-y-6
- Section gaps: gap-8
- Tight data rows: gap-2

**Grid Structure**:
- Dashboard: 3-4 column grid (lg:grid-cols-4)
- Engine list: 2-3 columns (md:grid-cols-2 lg:grid-cols-3)
- Main content: max-w-7xl mx-auto px-8

---

## Component Library

### Navigation
- **Sidebar**: Fixed left, w-64, minimalist nav with icons
- **Top Bar**: Breadcrumbs, search, admin profile (h-16)
- **Tabs**: Underline style for section switching

### Dashboard Cards
- Stat cards with large numbers (text-3xl font-bold)
- Icon + label + value + trend indicator
- Minimal borders, subtle shadows
- Hover state: subtle lift (shadow-lg transition)

### Data Tables
- Sticky headers with sort indicators
- Row hover states for scanability
- Inline status badges (Active/Paused/Failed)
- Pagination footer
- Action buttons right-aligned per row

### Engine Cards
- Header: Engine type icon + name
- Stats row: Daily limit, posts used (progress bar)
- Status indicator: Large dot (green/yellow/red)
- Footer actions: Edit, Pause, View Logs
- Grid layout with consistent card heights

### Status Indicators
- Health dots: Large (h-3 w-3), prominent placement
- Progress bars: Thin (h-2), percentage inside
- Badges: Rounded-full px-3 py-1 text-xs
- Alert banners: Full-width with icon + dismissible

### Forms
- Label above input pattern
- Input spacing: space-y-4
- Grouped sections with borders
- Inline validation messages
- Action buttons: Primary right, Cancel left

### Campaign Monitor
- Live stats with auto-refresh indicator
- Progress timeline (vertical)
- URL export button prominent
- Error accordion for failed jobs
- "Launch Swarm" primary CTA (large, prominent)

### Logs/Jobs Table
- Timestamp column (monospace)
- Status column with badges
- Filter chips above table
- Search bar integrated
- Export functionality

---

## Animations

**Minimal, Purposeful Only**:
- Page transitions: None (instant navigation)
- Loading states: Simple spinner or skeleton (no elaborate animations)
- Hover effects: transition-all duration-200 (subtle lift/shadow)
- Status changes: Fade transition on badge updates
- Real-time data: Pulse indicator on auto-refresh

---

## Key UX Patterns

1. **Overview Dashboard**: 4-stat hero (posts today, active engines, error rate, campaigns running) → Recent activity list → Quick actions
2. **Engines Page**: Filter bar → Grid of engine cards → "Add Engine" CTA floating
3. **Campaign Detail**: Header with status → Progress metrics → Content items table → Job logs accordion
4. **Job Logs**: Advanced filters (status, engine, date range) → Infinite scroll table → Export button

---

## Information Density Strategy

- Embrace data-dense layouts (don't oversimplify)
- Multi-column grids for cards (3-4 columns desktop)
- Compact table rows with clear hierarchy
- Side-by-side comparison views for engines
- Collapsible sections for less-critical data

---

## No Images Required

This is a data-focused admin tool - no hero images, marketing visuals, or decorative photography needed. All visual interest comes from typography, layout, and data visualization.