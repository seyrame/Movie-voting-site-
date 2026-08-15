import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, clientIpForVote, readJson } from "@/lib/api";
import { env } from "@/lib/env";
import {
  castVote,
  deviceIdentifierFromRequest,
  DEVICE_COOKIE,
} from "@/lib/services/vote.service";

export const dynamic = "force-dynamic";

const voteSchema = z.object({
  eventMovieId: z.string().min(1),
});

// Voting is the one action that must resist manipulation. The device cookie is
// the identity backstop, and this stricter per-bucket limit caps how fast even
// a cookie-rotating client can stuff a poll.
export const POST = apiHandler(
  async (request) => {
    const body = await readJson(request);
    const { eventMovieId } = voteSchema.parse(body);

    // Device identity, strongest available source first:
    //  1. An existing cinevote_device cookie (server-minted, unguessable).
    //  2. IP + user-agent hash — only when TRUST_PROXY=true puts a real client
    //     IP in X-Forwarded-For.
    //  3. Otherwise a fresh random ID persisted as an HttpOnly cookie.
    // We deliberately do NOT derive identity from client-supplied headers: that
    // would let anyone mint unlimited device IDs to cast extra votes.
    let deviceIdentifier = request.cookies.get(DEVICE_COOKIE)?.value;

    if (!deviceIdentifier) {
      const ip = clientIpForVote(request);
      const userAgent = request.headers.get("user-agent") ?? "unknown";
      deviceIdentifier =
        ip !== "unknown"
          ? deviceIdentifierFromRequest(ip, userAgent)
          : randomBytes(32).toString("hex");
    }

    await castVote(eventMovieId, deviceIdentifier);

    const res = NextResponse.json({ ok: true }, { status: 201 });
    res.cookies.set(DEVICE_COOKIE, deviceIdentifier, {
      httpOnly: true,
      sameSite: "strict",
      secure: env.NODE_ENV === "production",
      path: "/",
      // Same browser stays identified across events; clearing it re-votes is the
      // accepted no-auth weakness (see ADR-002), identical to clearing storage.
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  },
  { limit: 15, windowMs: 60_000 },
);
