import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { getLeaderboard } from "@/lib/services/vote.service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  eventId: z.string().optional(),
});

export const GET = apiHandler(async (request) => {
  const { eventId } = querySchema.parse({
    eventId: request.nextUrl.searchParams.get("eventId") ?? undefined,
  });
  const rows = await getLeaderboard(eventId);
  return NextResponse.json({ leaderboard: rows });
});
