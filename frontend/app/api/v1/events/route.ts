import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { createEvent, listEvents } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

const createEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(1000).optional().nullable(),
    votingStart: z.string().datetime().optional().nullable(),
    votingEnd: z.string().datetime().optional().nullable(),
    watchDate: z.string().datetime().optional().nullable(),
    movieIds: z.array(z.string()).optional(),
  })
  .refine(
    (d) =>
      !d.votingStart ||
      !d.votingEnd ||
      new Date(d.votingEnd) > new Date(d.votingStart),
    {
      message: "votingEnd must be later than votingStart",
      path: ["votingEnd"],
    },
  );

export const GET = apiHandler(async (request) => {
  requireAdmin(request);
  const events = await listEvents();
  return NextResponse.json({ events });
});

export const POST = apiHandler(async (request) => {
  requireAdmin(request);
  const body = await readJson(request);
  const input = createEventSchema.parse(body);
  const event = await createEvent({
    title: input.title,
    description: input.description,
    votingStart: input.votingStart ? new Date(input.votingStart) : null,
    votingEnd: input.votingEnd ? new Date(input.votingEnd) : null,
    watchDate: input.watchDate ? new Date(input.watchDate) : null,
    movieIds: input.movieIds,
  });
  return NextResponse.json({ event }, { status: 201 });
});
