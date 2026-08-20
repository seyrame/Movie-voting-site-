import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class VoteError extends Error {
  status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = "VoteError";
    this.status = status;
  }
}

/**
 * HttpOnly cookie that carries the server-minted device ID. It keeps the same
 * browser identified across events so "one vote per device per event" is
 * enforced consistently even when no reverse proxy supplies a real client IP.
 */
export const DEVICE_COOKIE = "cinevote_device";

/** Stable per-device fingerprint derived from IP + user agent. */
export function deviceIdentifierFromRequest(ip: string, userAgent: string) {
  return createHash("sha256").update(`${ip}|${userAgent}`).digest("hex");
}

/** True when this device already cast a vote in the given event. */
export async function hasVotedForEvent(
  eventId: string,
  deviceIdentifier: string,
): Promise<boolean> {
  if (!deviceIdentifier) return false;
  const vote = await prisma.vote.findUnique({
    where: {
      eventId_deviceIdentifier: { eventId, deviceIdentifier },
    },
    select: { id: true },
  });
  return !!vote;
}

export async function castVote(eventMovieId: string, deviceIdentifier: string) {
  const eventMovie = await prisma.eventMovies.findUnique({
    where: { id: eventMovieId },
    include: { event: true },
  });

  if (!eventMovie) {
    throw new VoteError("This movie is not part of a voting event.", 400);
  }

  const event = eventMovie.event;

  if (event.status !== "ACTIVE") {
    throw new VoteError("Voting is not open for this event.");
  }

  if (event.votingEnd && event.votingEnd.getTime() <= Date.now()) {
    throw new VoteError("Voting has ended.");
  }

  if (event.votingStart && event.votingStart.getTime() > Date.now()) {
    throw new VoteError("Voting has not started yet.");
  }

  const existing = await prisma.vote.findUnique({
    where: {
      eventId_deviceIdentifier: { eventId: event.id, deviceIdentifier },
    },
  });

  if (existing) {
    throw new VoteError("You have already voted in this event.");
  }

  try {
    return await prisma.vote.create({
      data: {
        eventMovieId,
        eventId: event.id,
        deviceIdentifier,
      },
    });
  } catch (err) {
    // Two concurrent requests can both pass the duplicate check above; the
    // unique constraint is the source of truth. Map it to the same 409 copy.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new VoteError("You have already voted in this event.");
    }
    throw err;
  }
}

export async function getLeaderboard(eventId?: string) {
  const event = eventId
    ? await prisma.movieEvents.findUnique({ where: { id: eventId } })
    : await prisma.movieEvents.findFirst({
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      });

  if (!event) return [];

  const eventMovies = await prisma.eventMovies.findMany({
    where: { eventId: event.id },
    include: {
      movie: true,
      _count: { select: { votes: true } },
    },
  });

  return eventMovies
    .map((em) => ({
      eventMovieId: em.id,
      movieId: em.movieId,
      title: em.movie.title,
      votes: em._count.votes,
      rating: em.movie.rating,
    }))
    .sort((a, b) => b.votes - a.votes)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}
