import { NextResponse } from "next/server";
import { apiHandler, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import { closeEvent } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

export const PATCH = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const result = await closeEvent(id);
  if (!result) throw new ApiError(404, "Event not found");
  return NextResponse.json(result);
});
