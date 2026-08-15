# CineVote — Deployment Guide

CineVote is a single Next.js application: one server process serves both the
REST API (`/api/v1`) and the built SPA. The whole product deploys as a single
unit plus a MySQL database.

## Option A — Docker Compose (recommended)

### 1. Configure secrets

Copy `.env.example` values into your environment or a `.env` file:

```bash
# .env (next to docker-compose.yml)
ADMIN_API_KEY=$(openssl rand -hex 32)   # REQUIRED — strong secret
MYSQL_ROOT_PASSWORD=change-me-root
MYSQL_PASSWORD=change-me
TMDB_ACCESS_TOKEN=your_tmdb_v4_token
# TRUST_PROXY=true   # only if a reverse proxy sets X-Forwarded-For in front
```

### 2. Build and run

```bash
docker compose up -d --build
```

On first boot the container applies committed migrations (`prisma migrate
deploy`) then starts the Next.js server. The service is available at
http://localhost:3000 (API under `/api/v1`).

Optionally seed demo data:

```bash
docker compose exec app npx prisma db seed --schema frontend/prisma/schema.prisma
```

**Custom movie uploads.** The compose file mounts a named `uploads` volume at
`/app/frontend/public/uploads` so community-uploaded posters/videos (custom,
non-TMDb submissions) survive container restarts and redeploys. Files are
validated server-side (JPEG/PNG/WebP/GIF images ≤ 5 MB, MP4/WebM/MOV videos ≤
200 MB) and served through the `/api/v1/uploads/...` route (Next.js production
does not serve files added to `public/` after startup, so a route handler with
Range support is used). If you deploy the Docker image without compose, mount a
persistent volume at that path yourself — otherwise uploads are lost on rebuild.

### 3. Reverse proxy (optional)

Put nginx/Traefik in front and forward everything to the app container. Set
`TRUST_PROXY=true` so the app reads the real client IP from `X-Forwarded-For`
for rate limiting and per-device vote identity. The proxy MUST overwrite
`X-Forwarded-For` with the real client address — never enable `TRUST_PROXY` when
the app is exposed directly. Without a proxy, per-device vote identity uses a
server-minted device cookie instead (see ADR-002).

## Option B — Manual deploy (VPS / PaaS)

1. **Build locally**

   ```bash
   npm ci
   npx prisma generate --schema frontend/prisma/schema.prisma
   npm run build
   ```

2. **Environment variables** (`NODE_ENV=production`):

   | Variable            | Required | Purpose                                      |
   | ------------------- | -------- | -------------------------------------------- |
   | `DATABASE_URL`      | yes      | MySQL connection string                      |
   | `ADMIN_API_KEY`     | yes      | Admin dashboard secret (must not be default) |
   | `CORS_ORIGIN`       | no*      | Allowed browser origin (split hosting only)  |
   | `TMDB_API_KEY`      | no*      | v3 key (if not using a v4 token)             |
   | `TMDB_ACCESS_TOKEN` | no       | v4 access token                              |
   | `PORT`              | no       | Defaults to `3000`                           |
   | `TRUST_PROXY`       | no       | `true` only behind a trusted reverse proxy   |

   *Movie search/recommendation metadata requires one TMDb credential.

3. **Prepare the database**

   ```bash
   npx prisma migrate deploy --schema frontend/prisma/schema.prisma
   npx prisma db seed --schema frontend/prisma/schema.prisma   # optional demo data
   ```

4. **Run**

   ```bash
   npm run start -w frontend    # i.e. next start
   ```

The server now serves the SPA **and** the API on `PORT`. Point your domain at it
(or a reverse proxy in front of it). Add a process manager (systemd, PM2) and a
health check on `/api/v1/health`.

## Production checklist

- [ ] `ADMIN_API_KEY` is a strong random value (the server refuses to start with the default).
- [ ] `NODE_ENV=production` is set.
- [ ] TMDb credentials configured (search + recommendation metadata work).
- [ ] Health endpoint `/api/v1/health` reports `status: ok` (DB connected).
- [ ] TLS terminates at the reverse proxy.
- [ ] Committed migrations used instead of `db push` for a permanent install.
