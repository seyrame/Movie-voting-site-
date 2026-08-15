import { NextResponse } from "next/server";
import { apiHandler, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import { deleteRecommendation } from "@/lib/services/recommendation.service";

export const dynamic = "force-dynamic";

export const DELETE = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const deleted = await deleteRecommendation(id);
  if (!deleted) throw new ApiError(404, "Recommendation not found");
  return new NextResponse(null, { status: 204 });
});
