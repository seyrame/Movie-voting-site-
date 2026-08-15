import { ApiError } from "@/lib/http";

// Per-process sliding-window hit log, keyed by the rate-limit client key
// (real client IP when a proxy provides one, otherwise a per-browser cookie /
// user-agent bucket — see api.ts). Good enough for the single-unit deployment
// (one Next server); see DEPLOYMENT.md for scaling notes.
const hits = new Map<string, number[]>();

let lastSweep = 0;

export function rateLimit(key: string, windowMs = 60_000, limit = 120): void {
  const now = Date.now();

  // Opportunistically drop stale buckets so one-time visitors can't grow the
  // map without bound over the lifetime of the process.
  if (hits.size > 10_000 && now - lastSweep > windowMs) {
    lastSweep = now;
    for (const [k, times] of hits) {
      if (times[times.length - 1] <= now - windowMs) hits.delete(k);
    }
  }

  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new ApiError(429, "Too many requests, please slow down.");
  }
  recent.push(now);
  hits.set(key, recent);
}
