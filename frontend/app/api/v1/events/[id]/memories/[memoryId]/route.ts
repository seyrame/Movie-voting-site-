import { NextResponse } from "next/server";
import { apiHandler, routeParam } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { ApiError } from "@/lib/http";
import { deleteEventMemory } from "@/lib/services/memory.service";

export const dynamic = "force-dynamic";

export const DELETE = apiHandler(async (request, context) => {
  requireAdmin(request);
  const memoryId = await routeParam(context, "memoryId");
  const eventId = await routeParam(context, "id");
  const deleted = await deleteEventMemory(memoryId, eventId);
  if (!deleted) throw new ApiError(404, "Memory not found.");
  return NextResponse.json({ ok: true });
});
