# ADR-006: MySQL as Primary Database

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Volume 2 recommends MySQL for reliability and structured data; PostgreSQL is an alternative.
- **Decision:** MySQL with Prisma ORM. Prisma schema is the single source of truth; migrations version the schema.
- **Consequences:**
  - Pro: well-understood relational database, easy hosting.
  - Pro: swapping to PostgreSQL later is a provider change plus minor type review.
  - Con: MySQL lacks some Postgres features (e.g., native arrays) — mitigated with a denormalized `genre` string field.
