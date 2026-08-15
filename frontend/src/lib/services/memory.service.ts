import type { MemoryKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/http";
import { assertUploadPath, uploadKindFromUrl } from "@/lib/uploads";

/** Max memories per event, so a completed night can't grow without bound. */
export const EVENT_MEMORY_LIMIT = 30;

export interface CreateEventMemoryInput {
  eventId: string;
  url: string;
  caption?: string | null;
  name?: string | null;
}

function serializeMemory(memory: {
  id: string;
  eventId: string;
  kind: MemoryKind;
  url: string;
  caption: string | null;
  name: string | null;
  createdAt: Date;
}) {
  return {
    id: memory.id,
    eventId: memory.eventId,
    kind: memory.kind,
    url: memory.url,
    caption: memory.caption,
    name: memory.name,
    createdAt: memory.createdAt,
  };
}

/**
 * Add a community memory (photo/video) to a completed Movie Night.
 * - The media must be a previously-uploaded file on this server (its kind is
 *   derived from the URL's allow-listed extension, never from the client).
 * - Only COMPLETED nights accept memories; a live/reopened event's gallery is
 *   frozen until it completes again.
 * - Bounded by EVENT_MEMORY_LIMIT to keep abuse/spam surface small.
 */
export async function createEventMemory(input: CreateEventMemoryInput) {
  if (!assertUploadPath(input.url)) {
    throw new ApiError(400, "Invalid upload path.");
  }
  const kind = uploadKindFromUrl(input.url);
  if (!kind) {
    throw new ApiError(400, "Invalid upload path.");
  }

  const event = await prisma.movieEvents.findUnique({
    where: { id: input.eventId },
    select: { id: true, status: true },
  });
  if (!event) {
    throw new ApiError(404, "Event not found.");
  }
  if (event.status !== "COMPLETED") {
    throw new ApiError(
      409,
      "Memories can only be added to a completed Movie Night.",
    );
  }

  const count = await prisma.eventMemories.count({
    where: { eventId: event.id },
  });
  if (count >= EVENT_MEMORY_LIMIT) {
    throw new ApiError(
      409,
      `This Movie Night already has ${EVENT_MEMORY_LIMIT} memories.`,
    );
  }

  const memory = await prisma.eventMemories.create({
    data: {
      eventId: event.id,
      kind: kind === "image" ? "IMAGE" : "VIDEO",
      url: input.url,
      caption: input.caption?.trim() || null,
      name: input.name?.trim() || null,
    },
  });
  return serializeMemory(memory);
}

/**
 * All memories attached to archived (past) Movie Nights, newest first. Events
 * that are live again (reopened) are excluded via the PreviousWinners join, so
 * the gallery only shows for nights currently in "Previous Movie Nights".
 */
export async function listEventMemories() {
  const memories = await prisma.eventMemories.findMany({
    where: { event: { winners: { some: {} } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return memories.map(serializeMemory);
}

/** Delete a single memory, scoped to its owning event (admin moderation). */
export async function deleteEventMemory(id: string, eventId: string) {
  const exists = await prisma.eventMemories.findFirst({
    where: { id, eventId },
  });
  if (!exists) return false;
  await prisma.eventMemories.delete({ where: { id } });
  return true;
}
