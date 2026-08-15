import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import { setRecommendationStatus } from "@/lib/services/recommendation.service";

export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
});

export const PATCH = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const body = await readJson(request);
  const { status } = statusSchema.parse(body);
  const recommendation = await setRecommendationStatus(id, status);
  if (!recommendation) throw new ApiError(404, "Recommendation not found");
  return NextResponse.json({ recommendation });
});
