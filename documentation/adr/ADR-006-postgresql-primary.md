# ADR-006: PostgreSQL (Supabase) as Primary Database

- **Status:** Accepted
- **Date:** 2026-08-01 (revised 2026-08-20)
- **Context:** Volume 2 recommends a managed relational database for
  reliability and structured data; PostgreSQL is the managed option.
- **Decision:** PostgreSQL via **Supabase** with Prisma ORM. Prisma schema is
  the single source of truth; migrations version the schema. Supabase also
  provides the Storage bucket for custom media uploads, which works with
  Vercel's ephemeral serverless filesystem.
- **Consequences:**
  - Pro: fully managed Postgres (point-in-time recovery, autoscaling) on the
    free tier, plus Storage in the same provider.
  - Pro: Postgres works out of the box with Vercel serverless (transaction
    pooler on port 6543, IPv4 reachable).
  - Pro: Prisma kept the provider switch a schema change plus type review.
  - Con: migration history for the MySQL era is replaced by a single Postgres
    baseline migration; no data migration was performed (fresh deploy).