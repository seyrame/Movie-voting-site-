import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { ApiError } from "@/lib/http";

/** Constant-time comparison; hashes first so a length mismatch isn't leaked. */
function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/** True when the request carries a valid admin API key header. */
export function isAdminRequest(request: NextRequest): boolean {
  const key =
    request.headers.get("x-admin-key") ?? request.headers.get("admin-key");
  return !!key && safeEqual(key, env.ADMIN_API_KEY);
}

/** Throw 401 unless the request is authenticated as admin. */
export function requireAdmin(request: NextRequest): void {
  if (!isAdminRequest(request)) {
    throw new ApiError(401, "Unauthorized");
  }
}
