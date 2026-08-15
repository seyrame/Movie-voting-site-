import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { getEventAnalytics } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  eventId: z.string().optional(),
});

export const GET = apiHandler(async (request) => {
  requireAdmin(request);
  const { eventId } = querySchema.parse({
    eventId: request.nextUrl.searchParams.get("eventId") ?? undefined,
  });
  const analytics = await getEventAnalytics(eventId);
  return NextResponse.json({ analytics });
});
