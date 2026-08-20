import { Prisma, type EventStatus } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export interface EventWithNominees {
  event: {
    id: string;
    title: string;
    description: string | null;
    votingStart: Date | null;
    votingEnd: Date | null;
    watchDate: Date | null;
    status: EventStatus;
    createdAt: Date;
  };
  nominees: Array<{
    id: string;
    votes: number;
    movie: {
      id: string;
      tmdbId: number | null;
      title: string;
      posterUrl: string | null;
      backdropUrl: string | null;
      overview: string | null;
      releaseDate: Date | null;
      runtime: number | null;
      rating: number | null;
      genre: string | null;
    };
    recommendedBy?: string | null;
    recommendedByDepartment?: string | null;
  }>;
}

const movieSelect = {
  id: true,
  tmdbId: true,
  title: true,
  posterUrl: true,
  backdropUrl: true,
  overview: true,
  releaseDate: true,
  runtime: true,
  rating: true,
  genre: true,
  videoUrl: true,
  isCustom: true,
} satisfies Prisma.MoviesSelect;

/**
 * Auto-close the active event once its voting window has elapsed, declaring the
 * winner exactly as an admin close would. Called lazily from the read path so
 * the "automatic countdown → winner announcement" flow described in Volume 1
 * works without a scheduler: the first request after voting ends performs the
 * close, and every later request sees a COMPLETED event + archived winner.
 */
export async function maybeAutoCloseExpiredActiveEvent(): Promise<void> {
  const expired = await prisma.movieEvents.findFirst({
    where: {
      status: "ACTIVE",
      votingEnd: { not: null, lte: new Date() },
    },
    select: { id: true },
  });
  if (!expired) return;
  try {
    await closeEvent(expired.id);
  } catch (err) {
    // A concurrent request may have closed the same event first and hit a
    // serializable-isolation conflict (P2034) or the unique winner upsert
    // (P2002), or read the now-COMPLETED event and thrown a 409. Both are the
    // desired outcome — the event is COMPLETED either way, so ignore them.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      (err.code === "P2034" || err.code === "P2002")
    ) {
      return;
    }
    if (err instanceof ApiError && err.status === 409) {
      return;
    }
    throw err;
  }
}

/** The current voting event — the most recently created ACTIVE one, falling back to the latest upcoming (never a completed or closed one). */
export async function getCurrentEvent() {
  await maybeAutoCloseExpiredActiveEvent();

  const active = await prisma.movieEvents.findFirst({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    include: {
      eventMovies: {
        include: {
          movie: { select: movieSelect },
          _count: { select: { votes: true } },
        },
        orderBy: { votes: { _count: "desc" } },
      },
    },
  });

  if (active) return active;

  // Fall back to the latest upcoming event so the site can preview the next
  // Movie Night.
  const upcoming = await prisma.movieEvents.findFirst({
    where: { status: "UPCOMING" },
    orderBy: { createdAt: "desc" },
    include: {
      eventMovies: {
        include: {
          movie: { select: movieSelect },
          _count: { select: { votes: true } },
        },
        orderBy: { votes: { _count: "desc" } },
      },
    },
  });

  if (upcoming) return upcoming;

  // No live session and no scheduled follow-up? Surface the most recently
  // completed night so the winner announcement renders right after voting
  // closes. Once the next event is scheduled, the preview takes over again.
  return prisma.movieEvents.findFirst({
    where: { status: "COMPLETED" },
    orderBy: { createdAt: "desc" },
    include: {
      eventMovies: {
        include: {
          movie: { select: movieSelect },
          _count: { select: { votes: true } },
        },
        orderBy: { votes: { _count: "desc" } },
      },
    },
  });
}

/** Serialize an event for the API, mapping vote counts and recommender info. */
export async function toEventWithNominees(
  event: Awaited<ReturnType<typeof getCurrentEvent>>,
): Promise<EventWithNominees | null> {
  if (!event) return null;

  // Resolve the recommender (name + department) for each nominated movie from
  // its latest approved recommendation.
  const recommendations = await prisma.recommendation.findMany({
    where: {
      movieId: { in: event.eventMovies.map((em) => em.movieId) },
      // ARCHIVED recs are the previous round's approved suggestions — they are
      // no longer shown publicly but still carry the "recommended by" credit.
      status: { in: ["APPROVED", "ARCHIVED"] },
    },
    orderBy: { createdAt: "desc" },
  });
  // Keep the LATEST approved recommendation per movie (list is newest-first,
  // so only assign when the movie isn't resolved yet).
  const recommenderByMovie = new Map<
    string,
    (typeof recommendations)[number]
  >();
  for (const r of recommendations) {
    if (!recommenderByMovie.has(r.movieId)) {
      recommenderByMovie.set(r.movieId, r);
    }
  }

  return {
    event: {
      id: event.id,
      title: event.title,
      description: event.description,
      votingStart: event.votingStart,
      votingEnd: event.votingEnd,
      watchDate: event.watchDate,
      status: event.status,
      createdAt: event.createdAt,
    },
    nominees: event.eventMovies.map((em) => {
      const recommender = recommenderByMovie.get(em.movieId);
      return {
        id: em.id,
        eventId: event.id,
        votes: em._count.votes,
        movie: em.movie,
        recommendedBy: recommender?.name ?? null,
        recommendedByDepartment: recommender?.department ?? null,
      };
    }),
  };
}

export interface CreateEventInput {
  title: string;
  description?: string | null;
  votingStart?: Date | null;
  votingEnd?: Date | null;
  watchDate?: Date | null;
  movieIds?: string[];
}

/** Create an event and attach the chosen movies as nominees. */
export async function createEvent(input: CreateEventInput) {
  const event = await prisma.movieEvents.create({
    data: {
      title: input.title.trim(),
      description: input.description?.trim() || null,
      votingStart: input.votingStart,
      votingEnd: input.votingEnd,
      watchDate: input.watchDate,
      status: "UPCOMING",
    },
  });

  if (input.movieIds?.length) {
    await prisma.eventMovies.createMany({
      data: input.movieIds.map((movieId) => ({
        eventId: event.id,
        movieId,
      })),
      skipDuplicates: true,
    });
  }

  return serializeEventDetail(
    await prisma.movieEvents.findUnique({
      where: { id: event.id },
      include: {
        eventMovies: {
          include: {
            movie: true,
            _count: { select: { votes: true } },
          },
        },
      },
    }),
  );
}

/**
 * Close an event: set status COMPLETED, pick the top-voted nominee and archive
 * it in PreviousWinners. The whole read+write runs in one serializable
 * transaction so a vote landing mid-close can't flip the leader or be missed
 * from the archived tally. The round's nomination recommendations are archived
 * too, so "Upcoming Recommendations" resets once voting is over.
 */
export async function closeEvent(eventId: string) {
  return prisma.$transaction(
    async (tx) => {
      const event = await tx.movieEvents.findUnique({
        where: { id: eventId },
        include: {
          eventMovies: {
            include: {
              movie: true,
              _count: { select: { votes: true } },
            },
          },
        },
      });

      if (!event) return null;

      // Only a live voting session may be closed. Re-closing a completed event
      // would recompute/overwrite an already-archived winner.
      if (event.status !== "ACTIVE") {
        throw new ApiError(409, "Only an active voting event can be closed.");
      }

      if (event.eventMovies.length === 0) {
        throw new ApiError(409, "Cannot close an event with no nominees.");
      }

      // This night's nomination recs are no longer "upcoming" once voting is
      // over — archive them (preserving recommender credit) so a fresh list can
      // accumulate for the next night.
      const archiveRecs = tx.recommendation.updateMany({
        where: {
          movieId: { in: event.eventMovies.map((em) => em.movieId) },
          status: { in: ["PENDING", "APPROVED"] },
        },
        data: { status: "ARCHIVED" },
      });

      // Serialize the completed event into the admin detail contract.
      const serialized = () =>
        serializeEventDetail({ ...event, status: "COMPLETED" });

      // Always crown a winner, even with zero votes: the top nominee still
      // represents the night's featured movie, and archiving it guarantees the
      // completed night shows up in "Previous Movie Nights" instead of silently
      // disappearing from history (which looked like the close never happened).
      const leader = [...event.eventMovies].sort(
        (a, b) =>
          b._count.votes - a._count.votes ||
          a.movie.title.localeCompare(b.movie.title),
      )[0];

      await tx.previousWinners.upsert({
        where: { eventId },
        update: {
          movieId: leader.movieId,
          votes: leader._count.votes,
        },
        create: {
          eventId,
          movieId: leader.movieId,
          votes: leader._count.votes,
        },
      });
      await tx.movieEvents.update({
        where: { id: eventId },
        data: { status: "COMPLETED" },
      });
      await archiveRecs;

      return {
        event: serialized(),
        winner: { movieId: leader.movieId, votes: leader._count.votes },
      };
    },
    { isolationLevel: "Serializable" },
  );
}

/** All archived winners for the Movie Night History section. */
export async function getPreviousWinners() {
  const winners = await prisma.previousWinners.findMany({
    orderBy: { completedDate: "desc" },
    include: { event: true, movie: true },
  });

  // Resolve the recommender (name + department) for each winning movie from its
  // latest approved recommendation, so the winner card can credit the person.
  const movieIds = winners.map((w) => w.movieId);
  const recommendations = movieIds.length
    ? await prisma.recommendation.findMany({
        where: {
          movieId: { in: movieIds },
          status: { in: ["APPROVED", "ARCHIVED"] },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  // Keep the LATEST approved recommendation per movie.
  const recommenderByMovie = new Map<
    string,
    (typeof recommendations)[number]
  >();
  for (const r of recommendations) {
    if (!recommenderByMovie.has(r.movieId)) {
      recommenderByMovie.set(r.movieId, r);
    }
  }

  return winners.map((w) => ({
    ...w,
    recommendedBy: recommenderByMovie.get(w.movieId)?.name ?? null,
    recommendedByDepartment:
      recommenderByMovie.get(w.movieId)?.department ?? null,
  }));
}

/** All events (admin dashboard), newest first, with nominee + vote counts. */
export async function listEvents() {
  const events = await prisma.movieEvents.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      eventMovies: { include: { _count: { select: { votes: true } } } },
    },
  });

  return events.map((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    votingStart: event.votingStart,
    votingEnd: event.votingEnd,
    watchDate: event.watchDate,
    status: event.status,
    createdAt: event.createdAt,
    movieCount: event.eventMovies.length,
    totalVotes: event.eventMovies.reduce((sum, em) => sum + em._count.votes, 0),
    movieIds: event.eventMovies.map((em) => em.movieId),
  }));
}

/** Single event detail with nominees and vote counts (admin dashboard). */
export async function getEventById(id: string) {
  const event = await prisma.movieEvents.findUnique({
    where: { id },
    include: {
      eventMovies: {
        include: {
          movie: true,
          _count: { select: { votes: true } },
        },
        orderBy: { movie: { title: "asc" } },
      },
    },
  });

  if (!event) return null;

  return serializeEventDetail(event);
}

/**
 * Serialize an event with its nominees into the AdminEventDetail contract
 * consumed by the admin dashboard (flattens _count.votes into `votes`).
 * Takes the shape produced by the shared include, so create/add/getOne all
 * return the same nominee payload.
 */
function serializeEventDetail(
  event: {
    id: string;
    title: string;
    description: string | null;
    votingStart: Date | null;
    votingEnd: Date | null;
    watchDate: Date | null;
    status: EventStatus;
    createdAt: Date;
    eventMovies: Array<{
      id: string;
      movie: {
        id: string;
        title: string;
      };
      _count: { votes: number };
    }>;
  } | null,
) {
  if (!event) return null;

  return {
    ...event,
    eventMovies: event.eventMovies.map((em) => ({
      id: em.id,
      movie: em.movie,
      votes: em._count.votes,
    })),
  };
}

export interface UpdateEventInput {
  title?: string;
  description?: string | null;
  votingStart?: Date | null;
  votingEnd?: Date | null;
  watchDate?: Date | null;
  status?: EventStatus;
}

/** Update event metadata and/or lifecycle status. */
export async function updateEvent(id: string, input: UpdateEventInput) {
  const exists = await prisma.movieEvents.findUnique({ where: { id } });
  if (!exists) return null;

  // Un-opening an ACTIVE event that already has votes would strand real tallies
  // (and the event could then never be closed). End voting via closeEvent instead.
  if (exists.status === "ACTIVE" && input.status === "UPCOMING") {
    const voteCount = await prisma.vote.count({ where: { eventId: id } });
    if (voteCount > 0) {
      throw new ApiError(
        409,
        "This event already has votes — close it to end voting instead of reopening.",
      );
    }
  }

  // Reopening a completed event (COMPLETED -> ACTIVE/UPCOMING) rolls back the
  // winner archived at close, so history doesn't claim a winner while the
  // event is live again.
  const rollbackWinner =
    exists.status === "COMPLETED" &&
    !!input.status &&
    input.status !== "COMPLETED";

  const data = {
    title: input.title?.trim(),
    description:
      input.description === undefined
        ? undefined
        : input.description?.trim() || null,
    votingStart: input.votingStart,
    votingEnd: input.votingEnd,
    watchDate: input.watchDate,
    status: input.status,
  };

  if (input.status === "ACTIVE") {
    // Guarding the ACTIVE flip must be atomic with the flip itself, otherwise
    // two concurrent opens of different events can both pass the count check
    // and leave two ACTIVE events (getCurrentEvent would silently orphan one).
    // The serializable transaction also archives the previous round's
    // suggestions atomically, so "Upcoming Recommendations" resets exactly once.
    await prisma.$transaction(
      async (tx) => {
        // Opening voting on an event with no nominees creates a session that
        // can never be closed (closeEvent rejects empty events). Refuse early.
        const nomineeCount = await tx.eventMovies.count({
          where: { eventId: id },
        });
        if (nomineeCount === 0) {
          throw new ApiError(
            409,
            "Cannot open voting for an event with no nominees.",
          );
        }

        // Opening voting without a deadline creates a window that can never
        // auto-close (maybeAutoCloseExpiredActiveEvent only closes on expiry),
        // so a votingEnd is required. Opening with one already in the past
        // would be auto-closed on the very next read — a confusing no-op that
        // strands the event. Refuse both up front.
        const effectiveVotingEnd =
          input.votingEnd === undefined ? exists.votingEnd : input.votingEnd;
        if (!effectiveVotingEnd) {
          throw new ApiError(
            409,
            "Cannot open voting without a voting end time — set a future votingEnd.",
          );
        }
        if (effectiveVotingEnd.getTime() <= Date.now()) {
          throw new ApiError(
            409,
            "Cannot open voting with a voting end in the past — set a future votingEnd.",
          );
        }

        const activeCount = await tx.movieEvents.count({
          where: { id: { not: id }, status: "ACTIVE" },
        });
        if (activeCount > 0) {
          throw new ApiError(
            409,
            "Another event is already active — close it before opening a new one.",
          );
        }

        await tx.movieEvents.update({ where: { id }, data });

        // Opening voting starts a new recommendation round: archive the
        // suggestions that were actually promoted into this event (APPROVED for
        // one of its nominated movies) so "Upcoming Recommendations" resets for
        // the new round. Approved suggestions for other movies are left alone —
        // archiving them globally would permanently destroy valid picks for
        // future nights. Unreviewed PENDING submissions are left untouched —
        // silently archiving them would remove them from the admin moderation
        // queue forever.
        const nominatedMovieIds = (
          await tx.eventMovies.findMany({
            where: { eventId: id },
            select: { movieId: true },
          })
        ).map((em) => em.movieId);

        if (nominatedMovieIds.length > 0) {
          await tx.recommendation.updateMany({
            where: {
              movieId: { in: nominatedMovieIds },
              status: "APPROVED",
            },
            data: { status: "ARCHIVED" },
          });
        }

        if (rollbackWinner) {
          await tx.previousWinners.deleteMany({ where: { eventId: id } });
          // Reopening starts a fresh round — the archived winner is already
          // being removed, so clear the stale tallies too. Otherwise previous
          // voters get a "you have already voted" 409 and the leaderboard shows
          // the old cumulative votes from a round that's being redone.
          await tx.vote.deleteMany({ where: { eventId: id } });
        }
      },
      { isolationLevel: "Serializable" },
    );
  } else if (rollbackWinner) {
    await prisma.$transaction(
      async (tx) => {
        await tx.movieEvents.update({ where: { id }, data });
        await tx.previousWinners.deleteMany({ where: { eventId: id } });
        await tx.vote.deleteMany({ where: { eventId: id } });
      },
      { isolationLevel: "Serializable" },
    );
  } else {
    await prisma.movieEvents.update({ where: { id }, data });
  }

  // Return the serialized detail so the admin API contract (AdminEventDetail)
  // stays consistent with the other event endpoints.
  return serializeEventDetail(
    await prisma.movieEvents.findUnique({
      where: { id },
      include: {
        eventMovies: {
          include: {
            movie: true,
            _count: { select: { votes: true } },
          },
          orderBy: { movie: { title: "asc" } },
        },
      },
    }),
  );
}

/** Promote approved movies (by id) into an event. */
export async function addMoviesToEvent(eventId: string, movieIds: string[]) {
  const event = await prisma.movieEvents.findUnique({ where: { id: eventId } });
  if (!event) return null;

  // Adding nominees mid-voting would dilute existing tallies — the same
  // integrity rule that blocks removal while an event is live. Only upcoming
  // events accept new nominees.
  if (event.status !== "UPCOMING") {
    throw new ApiError(
      409,
      "Nominees can only be added while the event is upcoming.",
    );
  }

  await prisma.eventMovies.createMany({
    data: movieIds.map((movieId) => ({ eventId, movieId })),
    skipDuplicates: true,
  });

  return serializeEventDetail(
    await prisma.movieEvents.findUnique({
      where: { id: eventId },
      include: {
        eventMovies: {
          include: {
            movie: true,
            _count: { select: { votes: true } },
          },
        },
      },
    }),
  );
}

/** Remove a nominee from an event. */
export async function removeMovieFromEvent(
  eventId: string,
  eventMovieId: string,
) {
  const exists = await prisma.eventMovies.findFirst({
    where: { id: eventMovieId, eventId },
    include: { event: true },
  });
  if (!exists) return false;

  // Removing a nominee mid-voting silently destroys real votes cast for it.
  // Refuse while the event is live so tally integrity is preserved.
  if (exists.event.status === "ACTIVE") {
    throw new ApiError(409, "Cannot remove a nominee while voting is open.");
  }

  await prisma.$transaction([
    prisma.vote.deleteMany({ where: { eventMovieId } }),
    prisma.eventMovies.delete({ where: { id: eventMovieId } }),
  ]);
  return true;
}

export interface EventAnalytics {
  event: {
    id: string;
    title: string;
    status: EventStatus;
    votingEnd: Date | null;
  } | null;
  totalVotes: number;
  participants: number;
  votesPerMovie: Array<{
    eventMovieId: string;
    movieId: string;
    title: string;
    votes: number;
    rating: number | null;
  }>;
}

/** Analytics for an event (or the current one): votes per movie + participation. */
export async function getEventAnalytics(
  eventId?: string,
): Promise<EventAnalytics> {
  // Roll an expired active event into its completed state before reporting, so
  // the dashboard never shows a stale "ACTIVE" session the countdown has ended.
  await maybeAutoCloseExpiredActiveEvent();

  const event = eventId
    ? await prisma.movieEvents.findUnique({ where: { id: eventId } })
    : await prisma.movieEvents.findFirst({
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
      });

  if (!event) {
    return { event: null, totalVotes: 0, participants: 0, votesPerMovie: [] };
  }

  const [eventMovies, uniqueDevices] = await Promise.all([
    prisma.eventMovies.findMany({
      where: { eventId: event.id },
      include: {
        movie: true,
        _count: { select: { votes: true } },
      },
    }),
    prisma.vote.groupBy({
      by: ["deviceIdentifier"],
      where: { eventId: event.id },
    }),
  ]);

  const votesPerMovie = eventMovies
    .map((em) => ({
      eventMovieId: em.id,
      movieId: em.movieId,
      title: em.movie.title,
      votes: em._count.votes,
      rating: em.movie.rating,
    }))
    .sort((a, b) => b.votes - a.votes);

  return {
    event: {
      id: event.id,
      title: event.title,
      status: event.status,
      votingEnd: event.votingEnd,
    },
    totalVotes: votesPerMovie.reduce((sum, m) => sum + m.votes, 0),
    participants: uniqueDevices.length,
    votesPerMovie,
  };
}
