import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler } from "@/lib/api";
import { searchAndReturn } from "@/lib/services/movie.service";

export const dynamic = "force-dynamic";

const searchSchema = z.object({
  q: z.string().trim().min(1).max(100),
});

export const GET = apiHandler(async (request) => {
  const { q } = searchSchema.parse({
    q: request.nextUrl.searchParams.get("q"),
  });
  const results = await searchAndReturn(q);
  return NextResponse.json({ results });
});
