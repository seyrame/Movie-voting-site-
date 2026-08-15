# CineVote — single production image (Next.js server = REST API + built SPA).
# The Next.js server (next start) serves both the /api/v1 route handlers and
# the static frontend, so the product deploys as a single unit plus a MySQL
# database.

# ---- deps: install workspace dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
RUN npm ci

# ---- build: generate Prisma client + build the Next.js app ----
FROM deps AS build
WORKDIR /app
# Placeholder only — prisma generate needs the env var resolved but never
# connects; the real value is injected at runtime.
ENV DATABASE_URL="mysql://placeholder:placeholder@localhost:3306/cinevote"
COPY . .
RUN npx prisma generate --schema frontend/prisma/schema.prisma
RUN npm run build -w frontend

# ---- runtime ----
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache openssl

COPY package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/frontend/.next ./frontend/.next
COPY --from=build /app/frontend/public ./frontend/public
COPY --from=build /app/frontend/package.json ./frontend/package.json
COPY --from=build /app/frontend/next.config.ts ./frontend/next.config.ts
COPY --from=build /app/frontend/prisma ./frontend/prisma
# Writable folder for runtime uploads (custom posters/videos). docker-compose
# mounts a named volume here so uploads persist across restarts.
RUN mkdir -p /app/frontend/public/uploads

EXPOSE 3000

# Apply committed migrations on boot, then start the server (API + SPA).
CMD ["sh", "-c", "npx prisma migrate deploy --schema frontend/prisma/schema.prisma && npm run start -w frontend"]
