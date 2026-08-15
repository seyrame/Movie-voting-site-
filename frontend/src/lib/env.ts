import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  // Set to "true" ONLY when a reverse proxy that sets X-Forwarded-For sits in
  // front of the app (see DEPLOYMENT.md). Next.js route handlers do not expose
  // the socket peer IP, so the vote fingerprint only trusts the proxy-supplied
  // header when this is on; otherwise attribution stays conservative.
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  TMDB_API_KEY: z.string().optional(),
  TMDB_ACCESS_TOKEN: z.string().optional(),
  TMDB_BASE_URL: z.string().url().default("https://api.themoviedb.org/3"),
  ADMIN_API_KEY: z.string().min(1).default("change-me"),
});

export type ServerEnv = z.infer<typeof envSchema>;

function parseEnv(): ServerEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      "Invalid environment variables: " +
        JSON.stringify(parsed.error.flatten().fieldErrors),
    );
  }
  return parsed.data;
}

// During `next build` the server isn't serving traffic yet and the Docker build
// has no runtime secrets (DATABASE_URL etc.) present. Skip hard validation so
// the image builds without them; it is enforced again at runtime (`next start` /
// `next dev`) where NEXT_PHASE is unset. The same applies to unit tests, which
// mock the database rather than requiring a live MySQL.
const duringBuild = process.env.NEXT_PHASE === "phase-production-build";
const duringTest = process.env.NODE_ENV === "test";

export const env: ServerEnv =
  duringBuild || duringTest
    ? (process.env as unknown as ServerEnv)
    : parseEnv();

if (!duringBuild && !duringTest) {
  if (env.NODE_ENV === "production" && env.ADMIN_API_KEY === "change-me") {
    throw new Error(
      "FATAL: ADMIN_API_KEY is still the insecure default 'change-me'. " +
        "Set a strong secret (e.g. `openssl rand -hex 32`) before running in production.",
    );
  }

  if (
    env.NODE_ENV === "production" &&
    !env.TMDB_API_KEY &&
    !env.TMDB_ACCESS_TOKEN
  ) {
    console.warn(
      "WARNING: No TMDb credentials set (TMDB_API_KEY or TMDB_ACCESS_TOKEN). " +
        "Movie search, recommendation metadata and trailers will fail until " +
        "one is configured.",
    );
  }
}
