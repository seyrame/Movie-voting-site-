import { PrismaClient } from "@prisma/client";

// Reuse a single PrismaClient across hot reloads in dev instead of exhausting
// the connection pool with a new instance per module reload.
const globalForPrisma = globalThis as unknown as {
  __cinevotePrisma?: PrismaClient;
};

let client: PrismaClient | undefined;

/**
 * Lazy singleton: the client is constructed on first use, never at module load.
 * This matters for `next build` — route modules are imported during the build
 * (and the Docker image build has no runtime secrets), and `new PrismaClient()`
 * throws if DATABASE_URL is missing. All access still goes through the same
 * `prisma` export, so call sites are unchanged; env.ts re-validates
 * DATABASE_URL at runtime, so the lazy client always gets a real URL in prod.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (!client) {
      client = globalForPrisma.__cinevotePrisma ?? new PrismaClient();
      if (process.env.NODE_ENV !== "production") {
        globalForPrisma.__cinevotePrisma = client;
      }
    }
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
