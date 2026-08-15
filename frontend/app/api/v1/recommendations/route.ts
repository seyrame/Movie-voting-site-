import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson } from "@/lib/api";
import {
  createRecommendation,
  listRecommendations,
} from "@/lib/services/recommendation.service";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  tmdbId: z.number().int().positive().optional().nullable(),
  movieTitle: z.string().trim().min(1).max(300).optional().nullable(),
  name: z.string().trim().min(2).max(100),
  department: z.string().trim().min(2).max(120),
  reason: z.string().trim().max(500).optional().nullable(),
  posterUrl: z.string().trim().max(300).optional().nullable(),
  videoUrl: z.string().trim().max(300).optional().nullable(),
});

export const GET = apiHandler(async () => {
  const recommendations = await listRecommendations();
  return NextResponse.json({ recommendations });
});

export const POST = apiHandler(async (request) => {
  const body = await readJson(request);
  const input = createSchema.parse(body);
  const recommendation = await createRecommendation(input);
  return NextResponse.json({ recommendation }, { status: 201 });
});
