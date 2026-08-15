import { NextResponse } from "next/server";
import { apiHandler, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import { removeMovieFromEvent } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

export const DELETE = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const eventMovieId = await routeParam(context, "eventMovieId");
  const removed = await removeMovieFromEvent(id, eventMovieId);
  if (!removed) throw new ApiError(404, "Nominee not found in event");
  return new NextResponse(null, { status: 204 });
});
