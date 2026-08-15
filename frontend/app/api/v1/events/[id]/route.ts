import { NextResponse } from "next/server";
import { z } from "zod";
import { apiHandler, readJson, routeParam } from "@/lib/api";
import { ApiError } from "@/lib/http";
import { requireAdmin } from "@/lib/admin";
import {
  getEventById,
  updateEvent,
  type UpdateEventInput,
} from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

const updateEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
    votingStart: z.string().datetime().optional().nullable(),
    votingEnd: z.string().datetime().optional().nullable(),
    watchDate: z.string().datetime().optional().nullable(),
    // Lifecycle transitions go through the dedicated endpoints (PATCH
    // /:id/close archives the winner). Only schedule/open are editable here so
    // a direct status write can't bypass winner archiving.
    status: z.enum(["UPCOMING", "ACTIVE"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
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

const toDate = (value: string | null | undefined): Date | null | undefined =>
  value === undefined ? undefined : value ? new Date(value) : null;

export const GET = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const event = await getEventById(id);
  if (!event) throw new ApiError(404, "Event not found");
  return NextResponse.json({ event });
});

export const PATCH = apiHandler(async (request, context) => {
  requireAdmin(request);
  const id = await routeParam(context, "id");
  const body = await readJson(request);
  const input = updateEventSchema.parse(body);

  const data: UpdateEventInput = {
    title: input.title,
    description: input.description,
    votingStart: toDate(input.votingStart),
    votingEnd: toDate(input.votingEnd),
    watchDate: toDate(input.watchDate),
    status: input.status,
  };

  const event = await updateEvent(id, data);
  if (!event) throw new ApiError(404, "Event not found");
  return NextResponse.json({ event });
});
