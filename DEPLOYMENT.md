# CineVote — Deployment Guide

CineVote is a single Next.js application: the same app serves the REST API
(`/api/v1`) and the SPA. It is designed to deploy on **Vercel** (serverless
Next.js) with **Supabase** providing the PostgreSQL database and the Storage
bucket for custom media (uploaded posters/videos/memories).

## Architecture

| Component | Provider | Notes |
| --------- | -------- | ----- |
| Next.js app (UI + `/api/v1`) | Vercel | Root Directory: `frontend` (set in the dashboard) |
| PostgreSQL | Supabase | Prisma ORM; use the transaction-mode pooler URL |
| Custom media (images/videos) | Supabase Storage | Public bucket `cinevote` |
| Movie metadata/trailers | TMDb | v3 key or v4 access token |

## 1. Create the Supabase project

1. Create a project at https://supabase.com.
2. **Database** → Project Settings → Database → Connection string → copy the
   **Pooler** (transaction, port `6543`) string and set
   `?pgbouncer=true`. Use this as `DATABASE_URL`.
   - A pooled URL (`-pooler.supabase.com:6543`) is preferred over the direct
     IPv6 port-5432 URL so Vercel's IPv4-only serverless functions can connect.
3. **Storage** → create a public bucket named `cinevote` (or the name you
   configured as `UPLOADS_BUCKET` in `frontend/src/lib/uploads.ts`). Set its
   `public` access so `getPublicUrl` returns a usable link.
4. **Project Settings → API** → copy the **Project URL** (`SUPABASE_URL`) and the
   **`service_role` secret** (`SUPABASE_SERVICE_ROLE_KEY`). The service key is
   server-side ONLY and is used inside route handlers to mint signed upload URLs
   — never expose it to the browser.

## 2. Configure environment variables

All of these are set in **Vercel → Project → Settings → Environment Variables**
(and locally in `frontend/.env.local`, see `frontend/.env.example`):

| Variable | Required | Purpose |
| -------- | -------- | ------- |
| `DATABASE_URL` | yes | Supabase pooler Postgres connection string |
| `ADMIN_API_KEY` | yes | Admin dashboard secret (must not be default) |
| `SUPABASE_URL` | yes | Supabase project URL (Storage) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase service role secret (server-only) |
| `TMDB_API_KEY` | no* | v3 key (if not using a v4 token) |
| `TMDB_ACCESS_TOKEN` | no* | v4 access token |
| `TRUST_PROXY` | no | `true` on Vercel (it sets `X-Forwarded-For`) |
| `CORS_ORIGIN` | no | Only for split UI/API hosting |

*Movie search/recommendation metadata requires one TMDb credential.

## 3. Apply the database migration

From a machine that can reach the Supabase database. Use the **session-mode**
pooler connection (port `5432`) for migrations — the transaction pooler
(`-pooler.supabase.com:6543?pgbouncer=true`) used at runtime does not support
Prisma Migrate's DDL and the command hangs. Set it temporarily for the command:

```bash
cd frontend
# Session pooler URL (port 5432), NOT the transaction-pooler URL
$env:DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres"
npx prisma migrate deploy
```

This creates all tables/enums from the committed migration
(`prisma/migrations/20260820120000_init`). The runtime `DATABASE_URL` (Vercel
and `.env.local`) stays on the transaction pooler. Optionally seed demo data:

```bash
npx prisma db seed
```

## 4. Deploy to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket.
2. In Vercel, **Add New Project** and import the repo.
3. Set **Root Directory** to `frontend` in **Project Settings → General**
   (the app lives in the `frontend/` subdirectory of the monorepo). `vercel.json`
   pins `framework: nextjs`; there are no other build settings to tweak.
4. Add the environment variables from step 2 (set `TRUST_PROXY=true` for
   production).
5. **Deploy.** The production URL serves the SPA and the API on the same origin.

### Storage bucket note

The upload endpoint (`POST /api/v1/uploads`) does not stream bytes through the
server — it validates the file metadata, mints a short-lived signed upload URL,
and the browser PUTs the bytes straight to Supabase Storage. This works on
serverless (no persistent disk) and keeps the permanent public URL in the
database. No volume mounts are needed.

## Local development

```bash
npm install
cd frontend
cp .env.example .env.local   # fill in real values
# Migrations use the session pooler (port 5432) — see step 3 above.
set DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
npx prisma migrate dev       # apply migrations to your Supabase DB
npm run dev                  # http://localhost:3000
```

If you don't want a remote DB for local work, run a local PostgreSQL and point
`DATABASE_URL` at it (`npx prisma migrate dev` again) — the app is provider-
agnostic through Prisma.

## Production checklist

- [ ] `ADMIN_API_KEY` is a strong random value (the server refuses to start with the default).
- [ ] TMDb credentials configured (search + recommendation metadata work).
- [ ] Supabase bucket `cinevote` exists and is public.
- [ ] Health endpoint `/api/v1/health` reports `status: ok` (DB connected).
- [ ] `TRUST_PROXY=true` set on Vercel so vote device identity works behind the proxy.
- [ ] Committed migrations used instead of `db push` for a permanent install.