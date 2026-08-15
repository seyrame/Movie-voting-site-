import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson, routeParam } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { createEventMemory } from "@/lib/services/memory.service";

export const dynamic = "force-dynamic";

const createMemorySchema = z.object({
  url: z.string().trim().min(1).max(500),
  caption: z.string().trim().max(300).optional().nullable(),
  name: z.string().trim().max(100).optional().nullable(),
});

export const POST = apiHandler(async (request, context) => {
  // Only the organizer (admin) may document the night in the archive — the
  // homepage gallery is meant to show what actually went on, curated by the
  // admin rather than open to arbitrary community uploads.
  requireAdmin(request);
  const eventId = await routeParam(context, "id");
  const body = await readJson(request);
  const input = createMemorySchema.parse(body);
  const memory = await createEventMemory({ eventId, ...input });
  return NextResponse.json({ memory }, { status: 201 });
});
