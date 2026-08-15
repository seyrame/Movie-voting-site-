# ADR-001: Modular Monolith over Microservices

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Volume 2 requires an architecture that scales from 100 to 100,000 users without premature complexity.
- **Decision:** CineVote is a modular monolith — a single deployable backend with clear module boundaries (`routes`, `controllers`, `services`), plus a separately deployed frontend SPA. No microservices.
- **Consequences:**
  - Pro: simpler deployment, one codebase, lower overhead for a community-scale app.
  - Pro: module boundaries still allow future extraction of services (e.g., voting) if scale demands it.
  - Con: a monolith deploys as one unit; a heavy module affects the whole process.
