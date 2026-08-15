import { env } from "@/lib/env";

const IMAGE_BASE = "https://image.tmdb.org/t/p";

// Simple in-memory TTL cache for TMDb responses (search 10 min, details 24 h).
// Cuts repeated upstream calls, protects the API from rate limits, and keeps
// the Movies table populated from cached detail lookups.
interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

function cacheGet<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

function cacheSet(key: string, value: unknown, ttlMs: number) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export interface TMDbGenre {
  id: number;
  name: string;
}

export interface TMDbMovie {
  id: number;
  title: string;
  overview: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string | null;
  vote_average: number;
  genres: TMDbGenre[];
  runtime: number | null;
}

interface TMDbSearchResponse {
  results: TMDbMovie[];
}

export class TMDbError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TMDbError";
  }
}

/**
 * User-facing copy returned when a TMDb-backed request fails (Volume 2 §13).
 * The technical cause stays in the server logs, not in the API response.
 */
export const TMDbErrorMessage =
  "Unable to fetch movie information. Try again later.";

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (env.TMDB_ACCESS_TOKEN) {
    headers.authorization = `Bearer ${env.TMDB_ACCESS_TOKEN}`;
  }
  return headers;
}

function buildUrl(path: string, params: Record<string, string | number> = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    search.set(key, String(value));
  }
  if (!env.TMDB_ACCESS_TOKEN && env.TMDB_API_KEY) {
    search.set("api_key", env.TMDB_API_KEY);
  }
  return `${env.TMDB_BASE_URL}${path}?${search.toString()}`;
}

async function get<T>(
  path: string,
  params?: Record<string, string | number>,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path, params), {
      headers: authHeaders(),
      // Don't let a hung upstream hold the request open indefinitely; fail fast
      // so the caller can surface a friendly 502 and move on.
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    // Network-level failure (DNS, reset, timeout) throws a raw TypeError — map
    // it to TMDbError so errorToResponse returns the user-facing 502 instead
    // of "Internal server error".
    const cause = err instanceof Error ? err.message : "network error";
    throw new TMDbError(`TMDb unreachable: ${cause}`);
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new TMDbError(
        "TMDb authentication failed. Set TMDB_API_KEY or TMDB_ACCESS_TOKEN.",
      );
    }
    throw new TMDbError(`TMDb request failed with status ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export function posterUrl(path: string | null, size: "w500" | "w780" = "w500") {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

export function backdropUrl(
  path: string | null,
  size: "w1280" | "original" = "w1280",
) {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

export async function searchMovies(query: string): Promise<TMDbMovie[]> {
  if (!query.trim()) return [];
  const normalized = query.trim();
  const cacheKey = `search:${normalized.toLowerCase()}`;

  const cached = cacheGet<TMDbMovie[]>(cacheKey);
  if (cached) return cached;

  const data = await get<TMDbSearchResponse>("/search/movie", {
    query: normalized,
    include_adult: "false",
    page: 1,
  });
  cacheSet(cacheKey, data.results, 10 * 60 * 1000);
  return data.results;
}

export async function getMovieDetails(tmdbId: number): Promise<TMDbMovie> {
  const cacheKey = `details:${tmdbId}`;

  const cached = cacheGet<TMDbMovie>(cacheKey);
  if (cached) return cached;

  const data = await get<TMDbMovie>(`/movie/${tmdbId}`, {});
  cacheSet(cacheKey, data, 24 * 60 * 60 * 1000);
  return data;
}

export interface TMDbVideo {
  key: string;
  name: string;
  site: string;
  type: string;
}

interface TMDbVideosResponse {
  results: TMDbVideo[];
}

/** YouTube embed URL for a TMDb video (autoplay keeps it a one-click popup). */
export function trailerEmbedUrl(video: TMDbVideo): string {
  return `https://www.youtube.com/embed/${video.key}?autoplay=1&rel=0`;
}

export async function getMovieVideos(tmdbId: number): Promise<TMDbVideo[]> {
  const cacheKey = `videos:${tmdbId}`;

  const cached = cacheGet<TMDbVideo[]>(cacheKey);
  if (cached) return cached;

  const data = await get<TMDbVideosResponse>(`/movie/${tmdbId}/videos`, {});
  cacheSet(cacheKey, data.results, 24 * 60 * 60 * 1000);
  return data.results;
}
