import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import { addMoviesToEvent } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

const addMoviesSchema = z.object({
  movieIds: z.array(z.string().min(1)).min(1),
});

export const POST = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const body = await readJson(request);
  const { movieIds } = addMoviesSchema.parse(body);
  const event = await addMoviesToEvent(id, movieIds);
  if (!event) throw new ApiError(404, "Event not found");
  return NextResponse.json({ event });
});
