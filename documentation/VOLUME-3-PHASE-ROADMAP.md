# Volume 3 — Phase Development Roadmap & Execution Strategy

# Project: **CineVote — Community Movie Night Platform**

> **Implementation note (2026-08-03):** All phases are complete. The `backend`
> workspace described in this roadmap was consolidated into the Next.js app
> (route handlers under `frontend/app/api/v1`), so references to `backend/` and
> the Express server below describe the historical plan. See the current README.

## Document Purpose

This document defines exactly how the CineVote project will be executed phase by phase.

Each phase has clear objectives, deliverables, and acceptance criteria. Phases build on each other without breaking existing functionality.

---

# Phase 0 — Foundation & Project Setup

**Goal:** Establish the full project foundation: planning, architecture, folder structure, design system, database schema, and development environment.

## Objectives

- Create a monorepo structure (`frontend`, `backend`, `database`, `documentation`).
- Initialize the frontend (Vite + React + TypeScript + Tailwind CSS).
- Initialize the backend (Express + TypeScript + Prisma).
- Define the normalized database schema in Prisma.
- Define the CineVote design system (colors, typography, spacing, components).
- Set up code quality tooling (ESLint, Prettier, Git).
- Document architecture decisions (ADRs).

## Deliverables

- Root workspace config (npm workspaces).
- `.gitignore`, `.env.example`, `README.md`.
- Frontend scaffold with design tokens (Tailwind theme).
- Backend scaffold with health endpoint and structured folders.
- `prisma/schema.prisma` with all tables from Volume 2.
- `documentation/` with Volumes 1–3 and ADRs.

## Acceptance Criteria

- `npm install` works from root.
- Frontend starts and renders the CineVote shell.
- Backend starts and serves `GET /api/v1/health`.
- Prisma schema validates (`prisma validate`).

---

# Phase 1 — UI Shell & Design System

**Goal:** Build the Netflix-inspired UI shell and reusable design system.

## Objectives

- Global layout: sticky Navbar, sections, Footer.
- Design system components: Button, Card, Badge, Skeleton, Modal, Input.
- Theme tokens wired into Tailwind.
- Responsive layout for mobile, tablet, desktop.

## Acceptance Criteria

- All design-system components are reusable and typed.
- The shell renders all placeholder sections from Volume 1.
- Mobile navigation works (hamburger menu).
- Consistent dark cinematic theme.

---

# Phase 2 — Movie Data & Recommendations

**Goal:** Integrate TMDb and implement the "Recommend for Next Movie Night" flow.

## Objectives

- Backend TMDb proxy service (search + details) with caching.
- Recommendation form (React Hook Form + Zod) with TMDb search autocomplete.
- Recommendations list ("Upcoming Recommendations" section).
- Duplicate recommendation detection.

## Acceptance Criteria

- Searching a movie returns posters, ratings, genres, runtime, overview.
- Submitting a recommendation creates a `PENDING` recommendation.
- Duplicate submissions are rejected gracefully.
- Recommendations display recommender name + department.

---

# Phase 3 — Voting System

**Goal:** Implement the current nominees, voting, countdown, and leaderboard.

## Objectives

- Event data model wired to the UI.
- Current Movie Candidates carousel with vote buttons.
- One-vote-per-device protection (localStorage + server device identifier).
- Real-time countdown that locks voting at zero.
- Live leaderboard with rankings.

## Acceptance Criteria

- Voting is locked after the countdown expires.
- A device cannot double-vote.
- Leaderboard updates and animates ranking changes.
- Winner is calculated automatically at close.

---

# Phase 4 — Admin Management

**Goal:** Build the admin dashboard for the organizer.

## Objectives

- Create/edit Movie Events (voting window, watch date).
- Approve/reject recommendations.
- Promote approved recommendations into an event.
- Remove inappropriate content.
- View analytics (votes per movie, participation).

## Acceptance Criteria

- Only the organizer can access admin routes.
- Approving a recommendation makes it votable in the next event.
- Events can be opened, closed, and archived.

---

# Phase 5 — History & Winner System

**Goal:** Finalize winner announcement, archiving, and movie night history.

## Objectives

- Winner announcement overlay with celebration animation.
- Previous Winners archive section.
- Event completion workflow.

## Acceptance Criteria

- When voting closes, winner is announced automatically.
- Completed events appear in Movie Night History.
- Watch date is shown for the winning movie.

---

# Phase 6 — Polish & Deployment

**Goal:** Optimize performance, accessibility, and ship.

## Objectives

- Lazy loading, image optimization, code splitting.
- Accessibility audit (keyboard nav, ARIA, contrast, focus).
- Error handling and empty states review.
- Environment-based deployment config.
- Testing (component + API).

## Acceptance Criteria

- Lighthouse scores high on performance/accessibility.
- All error paths are graceful.
- Production build deploys (frontend + backend + database).

---

# Execution Rules

Every phase must:

1. Review the previous phase's work.
2. Maintain consistency with Volumes 1–2.
3. Avoid breaking changes.
4. Explain architectural decisions before coding.
5. Verify with builds/tests before marking complete.

---

**End of Volume 3 — Phase Development Roadmap**
