import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// Prisma 6 with a prisma.config.ts skips its built-in .env loading, so load
// the dotfiles ourselves. Real process env always wins (dotenv never
// overrides it); among files, .env.local takes precedence over .env to match
// Next.js and Prisma's own conventions.
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
});
