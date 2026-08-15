import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/services/movie.service", () => ({
  upsertMovieFromTmdb: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const movies = {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const recommendation = {
    findFirst: vi.fn(),
    create: vi.fn(),
  };
  return {
    prisma: { movies, recommendation },
  };
});

import { prisma } from "@/lib/prisma";
import { upsertMovieFromTmdb } from "@/lib/services/movie.service";
import {
  createRecommendation,
  RecommendationError,
} from "@/lib/services/recommendation.service";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createRecommendation", () => {
  it("creates a custom movie row with uploaded media when no TMDb id is given", async () => {
    vi.mocked(prisma.movies.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.movies.create).mockResolvedValue({
      id: "movie-custom",
    } as Awaited<ReturnType<typeof prisma.movies.create>>);
    vi.mocked(prisma.recommendation.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.recommendation.create).mockResolvedValue({
      id: "rec-1",
      movie: { id: "movie-custom" },
    } as unknown as Awaited<ReturnType<typeof prisma.recommendation.create>>);

    const rec = await createRecommendation({
      movieTitle: "Our Student Film",
      name: "Seyram",
      department: "IT",
      posterUrl: "/api/v1/uploads/abc123.jpg",
      videoUrl: "/api/v1/uploads/clip456.mp4",
    });

    expect(upsertMovieFromTmdb).not.toHaveBeenCalled();
    expect(prisma.movies.create).toHaveBeenCalledWith({
      data: {
        title: "Our Student Film",
        posterUrl: "/api/v1/uploads/abc123.jpg",
        videoUrl: "/api/v1/uploads/clip456.mp4",
        isCustom: true,
      },
    });
    expect(prisma.recommendation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ movieId: "movie-custom" }),
      }),
    );
    expect(rec).not.toBeNull();
  });

  it("attaches freshly uploaded media when reusing an existing custom title", async () => {
    vi.mocked(prisma.movies.findFirst).mockResolvedValue({
      id: "movie-existing",
      posterUrl: "/api/v1/uploads/old.jpg",
      videoUrl: null,
    } as unknown as Awaited<ReturnType<typeof prisma.movies.findFirst>>);
    vi.mocked(prisma.movies.update).mockResolvedValue({
      id: "movie-existing",
    } as unknown as Awaited<ReturnType<typeof prisma.movies.update>>);
    vi.mocked(prisma.recommendation.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.recommendation.create).mockResolvedValue({
      id: "rec-1",
      movie: { id: "movie-existing" },
    } as unknown as Awaited<ReturnType<typeof prisma.recommendation.create>>);

    await createRecommendation({
      movieTitle: "Our Student Film",
      name: "Seyram",
      department: "IT",
      posterUrl: "/api/v1/uploads/new.jpg",
    });

    expect(prisma.movies.create).not.toHaveBeenCalled();
    expect(prisma.movies.update).toHaveBeenCalledWith({
      where: { id: "movie-existing" },
      data: {
        posterUrl: "/api/v1/uploads/new.jpg",
        videoUrl: null,
      },
    });
    expect(prisma.recommendation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ movieId: "movie-existing" }),
      }),
    );
  });

  it("rejects an external URL masquerading as a poster upload", async () => {
    await expect(
      createRecommendation({
        movieTitle: "Hacky",
        name: "Seyram",
        department: "IT",
        posterUrl: "https://evil.example/x.jpg",
      }),
    ).rejects.toThrow(RecommendationError);
    expect(prisma.movies.create).not.toHaveBeenCalled();
  });

  it("rejects a poster path that is not an upload path", async () => {
    await expect(
      createRecommendation({
        movieTitle: "Hacky",
        name: "Seyram",
        department: "IT",
        posterUrl: "/images/../../etc/passwd",
      }),
    ).rejects.toThrow("Invalid poster upload path");
  });
});
