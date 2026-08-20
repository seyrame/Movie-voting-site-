# CineVote — Community Movie Night Platform

A Netflix-inspired single-page community movie platform where groups of people
recommend movies, vote on which movie to watch at the next Movie Night, and let
the community decide — automatically, with a live countdown and winner
announcement.

> "Simple functionality with premium experience."

## Docs

- [Volume 1 — Master Project Charter](documentation/VOLUME-1-MASTER-CHARTER.md)
- [Volume 2 — Technical Architecture & Engineering Blueprint](documentation/VOLUME-2-TECHNICAL-ARCHITECTURE.md)
- [Volume 3 — Phase Development Roadmap](documentation/VOLUME-3-PHASE-ROADMAP.md)
- [Architecture Decision Records](documentation/adr/README.md)
- [Deployment Guide](DEPLOYMENT.md)

## Architecture

Single Next.js application (API + SPA in one unit):

```
cinevote
├── frontend     # Next.js App Router (SPA + REST API under /api/v1)
│   ├── app/api  # Route handlers = the backend (Prisma ORM + TMDb proxy)
│   ├── src      # React UI, hooks, services, admin dashboard
│   └── prisma   # Schema, committed migrations, seed
├── documentation # Volumes 1–3, ADRs
└── vercel.json   # Vercel config (framework: nextjs; root dir set in dashboard)
```

The Express-era `backend/` workspace was folded into Next.js route handlers, so
the product deploys as a single unit plus a managed Postgres + storage layer.

## Tech Stack

| Layer    | Technology                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------- |
| Frontend | React, TypeScript, Next.js, Tailwind CSS, Framer Motion, Zustand, TanStack Query, React Hook Form, Zod, Swiper, Lucide |
| Backend  | Next.js API Routes (Route Handlers), Prisma ORM                                                                     |
| Database | PostgreSQL (Supabase), Supabase Storage for custom media uploads                                                    |
| External | TMDb (The Movie Database) API for movie metadata                                                                    |

## Getting Started

### Prerequisites

- Node.js >= 20
- A Supabase project (Postgres + Storage) — see [DEPLOYMENT.md](DEPLOYMENT.md)

### Install

```bash
npm install
```

### Configure environment

Copy `frontend/.env.example` values into your own environment files:

```bash
# frontend/.env.local
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your_service_role_key"
TMDB_API_KEY="your_tmdb_v3_key"
TMDB_ACCESS_TOKEN="your_tmdb_v4_token"
# Required for the admin dashboard (generous, e.g. `openssl rand -hex 32`).
ADMIN_API_KEY="a-long-random-admin-key"
# Leave unset/false for local dev; set true on Vercel (which sets X-Forwarded-For).
TRUST_PROXY=false
```

### Run migrations

```bash
npm run db:migrate
```

### Start the dev server

```bash
npm run dev
```

- App + API: http://localhost:3000 (API under `/api/v1`)

## Quality checks

```bash
npm run typecheck   # TypeScript across the app
npm run lint        # ESLint
npm test            # Vitest unit tests
npm run build       # Production build
```

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md). Production runs on **Vercel** (Next.js
serverless — serves both the REST API and the SPA) backed by **Supabase**
(Postgres database + Storage buckets for custom media).

## Phases

See [Volume 3](documentation/VOLUME-3-PHASE-ROADMAP.md).

- [x] Phase 0 — Foundation & Project Setup
- [x] Phase 1 — UI Shell & Design System
- [x] Phase 2 — Movie Data & Recommendations
- [x] Phase 3 — Voting System
- [x] Phase 4 — Admin Management
- [x] Phase 5 — History & Winner System
- [x] Phase 6 — Polish & Deployment

## API Reference

Base URL: `http://localhost:3000/api/v1`

| Method | Path                               | Auth  | Purpose                                    |
| ------ | ---------------------------------- | ----- | ------------------------------------------ |
| GET    | `/health`                          | —     | Service + DB health                        |
| GET    | `/movies/search?q=`                | —     | TMDb movie search (proxy)                  |
| GET    | `/movies/:tmdbId/trailer`          | —     | Best YouTube trailer embed URL for a movie |
| GET    | `/events/current`                  | —     | Active event with nominees + vote counts   |
| GET    | `/events/leaderboard`              | —     | Nominees ranked by votes                   |
| GET    | `/events/history`                  | —     | Previous Movie Night winners               |
| GET    | `/recommendations`                 | —     | All recommendations                        |
| POST   | `/recommendations`                 | —     | Submit a recommendation                    |
| POST   | `/votes`                           | —     | Cast a vote (one per device per event)     |
| GET    | `/events`                          | Admin | List all events (management)               |
| GET    | `/events/:id`                      | Admin | Event detail with nominees                 |
| GET    | `/events/analytics?eventId=`       | Admin | Votes per movie + participation            |
| POST   | `/events`                          | Admin | Create an event                            |
| PATCH  | `/events/:id`                      | Admin | Update event (window, watch date, status)  |
| PATCH  | `/events/:id/close`                | Admin | Close event + declare winner               |
| POST   | `/events/:id/movies`               | Admin | Add approved movies to an event            |
| DELETE | `/events/:id/movies/:eventMovieId` | Admin | Remove a nominee from an event             |
| PATCH  | `/recommendations/:id/status`      | Admin | Approve / reject a recommendation          |
| DELETE | `/recommendations/:id`             | Admin | Remove a recommendation                    |

Admin endpoints require the `x-admin-key` header matching `ADMIN_API_KEY` in
`frontend/.env.local`. The frontend exposes the organizer dashboard via the
**Admin** button in the navbar.

## Data fallback

In **development**, when the API (or the database) is unreachable, the frontend
falls back to demo data so the UI remains fully explorable. In **production**
this fallback is disabled — a failed request shows a graceful empty/error state
instead of fake events, so users are never shown demo data they could act on.
