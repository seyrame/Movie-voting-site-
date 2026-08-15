# ADR-005: npm Workspaces Monorepo

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Volume 2 defines the top-level structure (`frontend`, `backend`, `database`, `documentation`).
- **Decision:** Use npm workspaces with a root `package.json`. Commands like `npm run dev` run backend and frontend concurrently.
- **Consequences:**
  - Pro: single `npm install`, shared tooling, easy orchestration.
  - Con: coupling of the two apps at the repo level (acceptable — they ship together).
