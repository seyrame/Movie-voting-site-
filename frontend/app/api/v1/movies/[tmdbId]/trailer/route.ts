import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, routeParam } from "@/lib/api";
import { getMovieTrailerUrl } from "@/lib/services/movie.service";

export const dynamic = "force-dynamic";

const detailSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const GET = apiHandler(async (_request, context) => {
  const { id } = detailSchema.parse({
    id: await routeParam(context, "tmdbId"),
  });
  const trailerUrl = await getMovieTrailerUrl(id);
  return NextResponse.json({ trailerUrl });
});
