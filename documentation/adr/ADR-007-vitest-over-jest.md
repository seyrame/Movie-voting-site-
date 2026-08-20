# ADR-007: Vitest over Jest for the Test Suite

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Volume 2 §15 lists Jest, React Testing Library, and Postman as testing tools. The project uses Vite on the frontend and native ESM on the backend.
- **Decision:** Use Vitest (with React Testing Library on the frontend) instead of Jest. Vitest reuses the existing Vite config/transform pipeline, runs natively on ESM (no Babel/Jest transforms needed), and is faster in watch mode. Tests live next to source (`*.test.ts(x)`).
- **Consequences:**
  - Pro: zero extra build tooling, fast runs, first-class TS, matches the Vite toolchain.
  - Pro: React Testing Library (per Volume 2) is still used for component tests.
  - Con: minor deviation from the doc's literal "Jest" — acceptable as a like-for-like tool substitution.

### Coverage

- **Frontend:** unit tests (`cn`, countdown parts) and component tests (`Button`) via Vitest + RTL.
- **Backend:** unit tests (device fingerprint, TMDb URL helpers, movie mapping) and API tests via Vitest + Supertest against `createApp()` with the database stubbed. Database (integration) tests require a running PostgreSQL and are run manually.
