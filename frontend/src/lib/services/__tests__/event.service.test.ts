import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => {
  const movieEvents = {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  };
  const eventMovies = { count: vi.fn(), createMany: vi.fn(), findMany: vi.fn() };
  const recommendation = { updateMany: vi.fn() };
  const previousWinners = { upsert: vi.fn(), deleteMany: vi.fn() };
  const vote = { count: vi.fn(), deleteMany: vi.fn() };
  const tx = {
    movieEvents,
    eventMovies,
    recommendation,
    previousWinners,
    vote,
  };

  return {
    prisma: {
      // Interactive form (callback, options) is used by closeEvent/updateEvent;
      // array form is kept available for any future batch writes.
      $transaction: vi.fn((arg: unknown, _opts?: unknown) => {
        void _opts;
        if (typeof arg === "function") return arg(tx);
        return Promise.all(arg as unknown[]);
      }),
      ...tx,
    },
  };
});

import { prisma } from "@/lib/prisma";
import {
  addMoviesToEvent,
  closeEvent,
  getCurrentEvent,
  maybeAutoCloseExpiredActiveEvent,
  updateEvent,
} from "@/lib/services/event.service";

type FindUniqueEvent = Awaited<
  ReturnType<typeof prisma.movieEvents.findUnique>
>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("closeEvent", () => {
  it("crowns the top nominee even when no votes were cast", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
      eventMovies: [
        { id: "em-1", movieId: "movie-1", movie: { title: "Interstellar" }, _count: { votes: 0 } },
        { id: "em-2", movieId: "movie-2", movie: { title: "Dune" }, _count: { votes: 0 } },
      ],
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.movieEvents.update).mockResolvedValue({
      id: "event-1",
      status: "COMPLETED",
    } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.update>>);

    const result = await closeEvent("event-1");

    // The event must still appear in "Previous Movie Nights" rather than
    // silently disappearing, so a winner is archived even with zero votes.
    expect(prisma.previousWinners.upsert).toHaveBeenCalledTimes(1);
    expect(result?.winner).toEqual({ movieId: "movie-2", votes: 0 });
    expect(result?.event).toMatchObject({ status: "COMPLETED" });
    expect(vi.mocked(prisma.movieEvents.update)).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "COMPLETED" } }),
    );
  });

  it("declares a winner when at least one vote exists", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
      eventMovies: [
        { id: "em-1", movieId: "movie-1", _count: { votes: 3 } },
        { id: "em-2", movieId: "movie-2", _count: { votes: 5 } },
      ],
    } as unknown as FindUniqueEvent);

    const result = await closeEvent("event-1");

    expect(prisma.previousWinners.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.previousWinners.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ movieId: "movie-2", votes: 5 }),
      }),
    );
    expect(result?.winner).toEqual({ movieId: "movie-2", votes: 5 });
  });

  it("breaks vote ties alphabetically so the winner is deterministic", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
      eventMovies: [
        { id: "em-1", movieId: "movie-z", movie: { title: "Zulu" }, _count: { votes: 3 } },
        { id: "em-2", movieId: "movie-a", movie: { title: "Alpha" }, _count: { votes: 3 } },
      ],
    } as unknown as FindUniqueEvent);

    const result = await closeEvent("event-1");

    expect(result?.winner).toEqual({ movieId: "movie-a", votes: 3 });
  });

  it("refuses to close an event that never opened voting", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      eventMovies: [{ id: "em-1", movieId: "movie-1", _count: { votes: 2 } }],
    } as unknown as FindUniqueEvent);

    await expect(closeEvent("event-1")).rejects.toThrow(
      "Only an active voting event can be closed.",
    );
  });

  it("refuses to re-close an already completed event", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "COMPLETED",
      eventMovies: [{ id: "em-1", movieId: "movie-1", _count: { votes: 2 } }],
    } as unknown as FindUniqueEvent);

    await expect(closeEvent("event-1")).rejects.toThrow(
      "Only an active voting event can be closed.",
    );
    expect(prisma.previousWinners.upsert).not.toHaveBeenCalled();
  });
});

describe("maybeAutoCloseExpiredActiveEvent", () => {
  it("auto-closes the expired active event and declares a winner", async () => {
    vi.mocked(prisma.movieEvents.findFirst).mockResolvedValue({
      id: "expired-1",
    } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.findFirst>>);
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "expired-1",
      status: "ACTIVE",
      eventMovies: [{ id: "em-1", movieId: "movie-1", _count: { votes: 4 } }],
    } as unknown as FindUniqueEvent);

    await maybeAutoCloseExpiredActiveEvent();

    expect(prisma.previousWinners.upsert).toHaveBeenCalledTimes(1);
    expect(vi.mocked(prisma.movieEvents.update)).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "COMPLETED" } }),
    );
  });

  it("does nothing when no active event has expired", async () => {
    vi.mocked(prisma.movieEvents.findFirst).mockResolvedValue(null);

    await maybeAutoCloseExpiredActiveEvent();

    expect(prisma.movieEvents.update).not.toHaveBeenCalled();
    expect(prisma.previousWinners.upsert).not.toHaveBeenCalled();
  });

  it("ignores a concurrent request that already closed the expired event", async () => {
    vi.mocked(prisma.movieEvents.findFirst).mockResolvedValue({
      id: "expired-1",
    } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.findFirst>>);
    // The event is now COMPLETED because another request closed it first, so
    // closeEvent throws a 409 — the lazy auto-close must treat that as done.
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "expired-1",
      status: "COMPLETED",
      eventMovies: [],
    } as unknown as FindUniqueEvent);

    await expect(maybeAutoCloseExpiredActiveEvent()).resolves.toBeUndefined();
    expect(prisma.previousWinners.upsert).not.toHaveBeenCalled();
  });
});

describe("updateEvent", () => {
  it("rolls back the archived winner when reopening a completed event", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "COMPLETED",
      eventMovies: [],
      votingEnd: new Date(Date.now() + 86_400_000),
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(2);
    vi.mocked(prisma.eventMovies.findMany).mockResolvedValue([]);
    vi.mocked(prisma.movieEvents.count).mockResolvedValue(0);

    await updateEvent("event-1", { status: "ACTIVE" });

    expect(vi.mocked(prisma.previousWinners.deleteMany)).toHaveBeenCalledWith({
      where: { eventId: "event-1" },
    });
    // A reopened round starts fresh — stale tallies would otherwise block old
    // voters with a 409 and keep the previous round's cumulative votes.
    expect(vi.mocked(prisma.vote.deleteMany)).toHaveBeenCalledWith({
      where: { eventId: "event-1" },
    });
  });

  it("clears stale votes when a completed event is reopened to upcoming", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "COMPLETED",
      eventMovies: [],
    } as unknown as FindUniqueEvent);

    await updateEvent("event-1", { status: "UPCOMING" });

    expect(vi.mocked(prisma.previousWinners.deleteMany)).toHaveBeenCalledWith({
      where: { eventId: "event-1" },
    });
    expect(vi.mocked(prisma.vote.deleteMany)).toHaveBeenCalledWith({
      where: { eventId: "event-1" },
    });
  });

  it("does not touch the winner when updating metadata only", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "COMPLETED",
      eventMovies: [],
    } as unknown as FindUniqueEvent);

    await updateEvent("event-1", { title: "Renamed" });

    expect(vi.mocked(prisma.previousWinners.deleteMany)).not.toHaveBeenCalled();
  });

  it("refuses to open voting while another event is active", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      votingEnd: new Date(Date.now() + 86_400_000),
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(3);
    vi.mocked(prisma.movieEvents.count).mockResolvedValue(1);

    await expect(updateEvent("event-1", { status: "ACTIVE" })).rejects.toThrow(
      "Another event is already active",
    );
  });

  it("refuses to reopen an active event that already has votes", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.vote.count).mockResolvedValue(3);

    await expect(
      updateEvent("event-1", { status: "UPCOMING" }),
    ).rejects.toThrow("already has votes");
  });

  it("refuses to open voting when the existing voting end is in the past", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      votingEnd: new Date(Date.now() - 1000),
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(3);

    await expect(updateEvent("event-1", { status: "ACTIVE" })).rejects.toThrow(
      "voting end in the past",
    );
    expect(prisma.movieEvents.update).not.toHaveBeenCalled();
  });

  it("refuses to open voting when the provided voting end is in the past", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      votingEnd: null,
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(3);

    await expect(
      updateEvent("event-1", {
        status: "ACTIVE",
        votingEnd: new Date(Date.now() - 60_000),
      }),
    ).rejects.toThrow("voting end in the past");
    expect(prisma.movieEvents.update).not.toHaveBeenCalled();
  });

  it("refuses to open voting without any voting end", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      votingEnd: null,
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(3);

    await expect(updateEvent("event-1", { status: "ACTIVE" })).rejects.toThrow(
      "without a voting end time",
    );
    expect(prisma.movieEvents.update).not.toHaveBeenCalled();
  });

  it("archives only the approved recommendations for this event's movies", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      votingEnd: new Date(Date.now() + 86_400_000),
      eventMovies: [],
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.eventMovies.count).mockResolvedValue(2);
    vi.mocked(prisma.eventMovies.findMany).mockResolvedValue([
      { movieId: "movie-1" },
      { movieId: "movie-2" },
    ] as unknown as Awaited<
      ReturnType<typeof prisma.eventMovies.findMany>
    >);
    vi.mocked(prisma.movieEvents.count).mockResolvedValue(0);

    await updateEvent("event-1", { status: "ACTIVE" });

    // Scoped to the opening event's nominees — approved suggestions for other
    // movies (future nights) are preserved rather than archived globally.
    expect(prisma.recommendation.updateMany).toHaveBeenCalledWith({
      where: { movieId: { in: ["movie-1", "movie-2"] }, status: "APPROVED" },
      data: { status: "ARCHIVED" },
    });
  });

  it("returns the serialized admin detail contract", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      title: "Movie Night",
      description: null,
      votingStart: null,
      votingEnd: null,
      watchDate: null,
      status: "UPCOMING",
      createdAt: new Date(),
      eventMovies: [
        {
          id: "em-1",
          movie: { id: "movie-1", title: "Interstellar" },
          _count: { votes: 3 },
        },
      ],
    } as unknown as FindUniqueEvent);

    const result = await updateEvent("event-1", { title: "Renamed" });

    expect(result?.eventMovies).toEqual([
      { id: "em-1", movie: { id: "movie-1", title: "Interstellar" }, votes: 3 },
    ]);
  });
});

describe("getCurrentEvent", () => {
  it("returns the active event when one exists", async () => {
    // No expired active event for the lazy auto-close to consider.
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(
      null as unknown as FindUniqueEvent,
    );
    vi.mocked(prisma.movieEvents.findFirst).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
      eventMovies: [],
    } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.findFirst>>);

    const result = await getCurrentEvent();

    expect(result?.id).toBe("event-1");
  });

  it("falls back to the most recent completed event when nothing is scheduled", async () => {
    // No expired active event, no active, no upcoming — only a completed night.
    vi.mocked(prisma.movieEvents.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "event-3",
        status: "COMPLETED",
        eventMovies: [],
      } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.findFirst>>);

    const result = await getCurrentEvent();

    expect(result?.id).toBe("event-3");
    expect(result?.status).toBe("COMPLETED");
  });

  it("prefers an upcoming preview over a completed event", async () => {
    vi.mocked(prisma.movieEvents.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "event-2",
        status: "UPCOMING",
        eventMovies: [],
      } as unknown as Awaited<ReturnType<typeof prisma.movieEvents.findFirst>>);

    const result = await getCurrentEvent();

    expect(result?.id).toBe("event-2");
  });
});

describe("addMoviesToEvent", () => {
  it("refuses to add nominees to an event that is not upcoming", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "ACTIVE",
    } as unknown as FindUniqueEvent);

    await expect(addMoviesToEvent("event-1", ["movie-1"])).rejects.toThrow(
      "Nominees can only be added while the event is upcoming.",
    );
    expect(prisma.eventMovies.createMany).not.toHaveBeenCalled();
  });

  it("adds nominees to an upcoming event", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
    } as unknown as FindUniqueEvent);
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue({
      id: "event-1",
      status: "UPCOMING",
      eventMovies: [],
    } as unknown as FindUniqueEvent);

    const result = await addMoviesToEvent("event-1", ["movie-1"]);

    expect(prisma.eventMovies.createMany).toHaveBeenCalledWith({
      data: [{ eventId: "event-1", movieId: "movie-1" }],
      skipDuplicates: true,
    });
    expect(result).not.toBeNull();
  });
});
