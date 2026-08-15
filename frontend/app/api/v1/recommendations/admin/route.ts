import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { listRecommendationsAll } from "@/lib/services/recommendation.service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (request) => {
  requireAdmin(request);
  const recommendations = await listRecommendationsAll();
  return NextResponse.json({ recommendations });
});
