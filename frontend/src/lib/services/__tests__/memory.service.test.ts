import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";

vi.mock("@/lib/prisma", () => {
  const movieEvents = {
    findUnique: vi.fn(),
  };
  const eventMemories = {
    count: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    delete: vi.fn(),
  };
  return {
    prisma: { movieEvents, eventMemories },
  };
});

import { prisma } from "@/lib/prisma";
import {
  createEventMemory,
  deleteEventMemory,
  EVENT_MEMORY_LIMIT,
  listEventMemories,
} from "@/lib/services/memory.service";

const COMPLETED_EVENT = { id: "evt-1", status: "COMPLETED" };
const ACTIVE_EVENT = { id: "evt-1", status: "ACTIVE" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createEventMemory", () => {
  it("creates an image memory with the kind derived from the URL", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(COMPLETED_EVENT as never);
    vi.mocked(prisma.eventMemories.count).mockResolvedValue(0);
    vi.mocked(prisma.eventMemories.create).mockResolvedValue({
      id: "mem-1",
      eventId: "evt-1",
      kind: "IMAGE",
      url: "/api/v1/uploads/pic-123.jpg",
      caption: "Snacks table",
      name: "Seyram",
      createdAt: new Date("2026-08-01T20:00:00Z"),
    } as never);

    const memory = await createEventMemory({
      eventId: "evt-1",
      url: "/api/v1/uploads/pic-123.jpg",
      caption: "Snacks table",
      name: "Seyram",
    });

    expect(prisma.eventMemories.create).toHaveBeenCalledWith({
      data: {
        eventId: "evt-1",
        kind: "IMAGE",
        url: "/api/v1/uploads/pic-123.jpg",
        caption: "Snacks table",
        name: "Seyram",
      },
    });
    expect(memory.kind).toBe("IMAGE");
  });

  it("derives VIDEO for a video URL", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(COMPLETED_EVENT as never);
    vi.mocked(prisma.eventMemories.count).mockResolvedValue(0);
    vi.mocked(prisma.eventMemories.create).mockResolvedValue({
      id: "mem-2",
      eventId: "evt-1",
      kind: "VIDEO",
      url: "/api/v1/uploads/clip.mp4",
      caption: null,
      name: null,
      createdAt: new Date(),
    } as never);

    await createEventMemory({ eventId: "evt-1", url: "/api/v1/uploads/clip.mp4" });

    expect(prisma.eventMemories.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ kind: "VIDEO" }) }),
    );
  });

  it("rejects an external URL masquerading as an upload", async () => {
    await expect(
      createEventMemory({
        eventId: "evt-1",
        url: "https://evil.example/pic.jpg",
      }),
    ).rejects.toThrow(ApiError);
    expect(prisma.eventMemories.create).not.toHaveBeenCalled();
  });

  it("rejects a path that is not an upload path", async () => {
    await expect(
      createEventMemory({ eventId: "evt-1", url: "/images/../etc/passwd" }),
    ).rejects.toThrow(ApiError);
    expect(prisma.eventMemories.create).not.toHaveBeenCalled();
  });

  it("rejects memories for an event that is not completed", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(ACTIVE_EVENT as never);
    try {
      await createEventMemory({ eventId: "evt-1", url: "/api/v1/uploads/pic.jpg" });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(409);
    }
    expect(prisma.eventMemories.create).not.toHaveBeenCalled();
  });

  it("throws 404 for a missing event", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(null);
    try {
      await createEventMemory({ eventId: "nope", url: "/api/v1/uploads/pic.jpg" });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(404);
    }
  });

  it("rejects when the event's memory limit is reached", async () => {
    vi.mocked(prisma.movieEvents.findUnique).mockResolvedValue(COMPLETED_EVENT as never);
    vi.mocked(prisma.eventMemories.count).mockResolvedValue(EVENT_MEMORY_LIMIT);
    try {
      await createEventMemory({ eventId: "evt-1", url: "/api/v1/uploads/pic.jpg" });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(409);
    }
  });
});

describe("listEventMemories", () => {
  it("only returns memories of archived events and serializes them", async () => {
    vi.mocked(prisma.eventMemories.findMany).mockResolvedValue([
      {
        id: "mem-1",
        eventId: "evt-1",
        kind: "IMAGE",
        url: "/api/v1/uploads/pic.jpg",
        caption: null,
        name: "Ama",
        createdAt: new Date("2026-08-01T20:00:00Z"),
      },
    ] as never);

    const memories = await listEventMemories();

    expect(prisma.eventMemories.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { event: { winners: { some: {} } } },
        orderBy: { createdAt: "desc" },
      }),
    );
    expect(memories[0].name).toBe("Ama");
  });
});

describe("deleteEventMemory", () => {
  it("returns false for a missing memory", async () => {
    vi.mocked(prisma.eventMemories.findFirst).mockResolvedValue(null);
    await expect(deleteEventMemory("nope", "evt-1")).resolves.toBe(false);
    expect(prisma.eventMemories.delete).not.toHaveBeenCalled();
  });

  it("returns false when the memory belongs to a different event", async () => {
    vi.mocked(prisma.eventMemories.findFirst).mockResolvedValue(null);
    await expect(deleteEventMemory("mem-1", "other-event")).resolves.toBe(
      false,
    );
    expect(prisma.eventMemories.delete).not.toHaveBeenCalled();
  });

  it("deletes an existing memory in the given event", async () => {
    vi.mocked(prisma.eventMemories.findFirst).mockResolvedValue({
      id: "mem-1",
      eventId: "evt-1",
    } as never);
    vi.mocked(prisma.eventMemories.delete).mockResolvedValue({
      id: "mem-1",
    } as never);
    await expect(deleteEventMemory("mem-1", "evt-1")).resolves.toBe(true);
    expect(prisma.eventMemories.findFirst).toHaveBeenCalledWith({
      where: { id: "mem-1", eventId: "evt-1" },
    });
  });
});
