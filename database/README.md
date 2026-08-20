# Database

The authoritative schema lives in `frontend/prisma/schema.prisma` (Prisma ORM).
Migrations are generated via `npm run db:migrate`.

## Models

- **MovieEvents** — a movie night session (voting window, watch date, status).
- **Movies** — normalized movie metadata sourced from TMDb.
- **Recommendation** — community submissions for future events (name + department attached).
- **EventMovies** — join table connecting movies to a voting event.
- **Vote** — one per device per event.
- **PreviousWinners** — movie night history archive.

## Design decisions

- `Vote.eventId` is denormalized so the rule **"one vote per device per event"**
  is enforced by a single `@@unique([eventId, deviceIdentifier])` constraint.
- `Movies.tmdbId` is unique to prevent duplicate movie records.
- `EventMovies` has `@@unique([eventId, movieId])` — a movie cannot be nominated
  twice in the same event.
- Device identity comes from a server-minted `cinevote_device` cookie (or the
  real client IP when behind a trusted proxy) — see ADR-002.

## Local setup

1. Create `frontend/.env.local` from `frontend/.env.example`.
2. Set `DATABASE_URL` to your PostgreSQL instance (Supabase pooler URL for
   production, or a local Postgres for development).
3. `npm run db:migrate` to create and migrate the database.
