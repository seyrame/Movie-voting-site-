import { createHash } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { ApiError, errorToResponse } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { DEVICE_COOKIE } from "@/lib/services/vote.service";

export interface ApiContext {
  params: Promise<Record<string, string | string[]>>;
}

type Handler = (
  request: NextRequest,
  context: ApiContext,
) => Promise<NextResponse>;

/** Per-route rate-limit tuning, passed to `apiHandler`. */
export interface ApiHandlerOptions {
  /** Sliding window length in ms (default 60_000). */
  windowMs?: number;
  /** Max requests per window for this route (default 120). */
  limit?: number;
}

/** Resolve a dynamic path segment to a plain string (Next 16 params can be
 *  `string | string[]`; our routes are always single-valued). */
export async function routeParam(
  context: ApiContext,
  key: string,
): Promise<string> {
  const params = await context.params;
  const value = params[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

/** Apparent client IP, or "" when none is visible. Only trusted when
 *  TRUST_PROXY=true (a reverse proxy that sets X-Forwarded-For sits in front
 *  of the app). When disabled, attacker-supplied headers are ignored entirely
 *  so rotating X-Forwarded-For can't mint fresh rate-limit buckets or device
 *  fingerprints. */
export function clientIp(request: NextRequest): string {
  if (!env.TRUST_PROXY) return "";
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "";
}

/** Apparent client IP for rate limiting; falls back to a sentinel bucket. */
export function clientIpForRateLimit(request: NextRequest): string {
  return clientIp(request) || "local";
}

/**
 * Client IP for the vote fingerprint. Next.js route handlers don't expose the
 * socket peer, so the header-derived IP is only trusted when TRUST_PROXY=true
 * (i.e. a reverse proxy that sets X-Forwarded-For sits in front of the app).
 * Otherwise "unknown" is returned and the vote route falls back to a
 * server-minted device cookie — attacker-supplied headers can never mint
 * duplicate device IDs.
 */
export function clientIpForVote(request: NextRequest): string {
  if (!env.TRUST_PROXY) return "unknown";
  return clientIpForRateLimit(request);
}

/** Wrap a route handler with rate limiting and centralized error mapping. */
export function apiHandler(
  handler: Handler,
  options: ApiHandlerOptions = {},
): Handler {
  return async (request, context) => {
    try {
      const { key, minted } = rateLimitClient(request);
      rateLimit(key, options.windowMs ?? 60_000, options.limit ?? 120);
      const res = await handler(request, context);
      // Give the browser its own rate-limit bucket on the very first request
      // (when no proxy IP and no cookie were available), so a shared
      // user-agent bucket never throttles a whole office behind NAT.
      if (minted) {
        res.cookies.set(RATE_LIMIT_COOKIE, key, {
          httpOnly: true,
          sameSite: "strict",
          secure: env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24, // 1 day
        });
      }
      return res;
    } catch (err) {
      return errorToResponse(err);
    }
  };
}

/** HttpOnly cookie carrying the anonymous per-browser rate-limit bucket used
 *  when no real client IP is visible (direct `next start`, no reverse proxy). */
const RATE_LIMIT_COOKIE = "cinevote_rate";

/**
 * Bucket key for rate limiting, strongest stable source first:
 *  1. Real client IP from a proxy/platform-provided header.
 *  2. The server-minted device cookie (already identified this browser).
 *  3. This request's own rate-limit cookie (minted on first response).
 *  4. User-agent fallback, so a cookie-less client (script/bot) still hits a
 *     bounded throttle instead of minting a fresh bucket per request.
 */
function rateLimitClient(request: NextRequest): {
  key: string;
  minted: boolean;
} {
  const ip = clientIp(request);
  if (ip) return { key: ip, minted: false };

  const device = request.cookies.get(DEVICE_COOKIE)?.value;
  if (device) return { key: `device:${device}`, minted: false };

  const session = request.cookies.get(RATE_LIMIT_COOKIE)?.value;
  if (session) return { key: session, minted: false };

  const ua = request.headers.get("user-agent") ?? "unknown";
  return {
    key: `ua:${createHash("sha256").update(ua).digest("hex")}`,
    minted: true,
  };
}

/** Safely parse a JSON request body (malformed JSON → 400). */
export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
}
