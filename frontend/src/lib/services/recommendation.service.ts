import type { RecommendationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { upsertMovieFromTmdb } from "@/lib/services/movie.service";
import { assertUploadPath } from "@/lib/uploads";

export interface CreateRecommendationInput {
  tmdbId?: number | null;
  movieTitle?: string | null;
  name: string;
  department: string;
  reason?: string | null;
  // Uploaded media for custom (non-TMDb) submissions. Both are optional; the
  // stored value is the server-returned URL (e.g. "/api/v1/uploads/<name>.jpg").
  posterUrl?: string | null;
  videoUrl?: string | null;
}

export class RecommendationError extends Error {
  status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = "RecommendationError";
    this.status = status;
  }
}

/**
 * Create a PENDING recommendation.
 * - Duplicate detection: an active (PENDING/APPROVED) recommendation for the
 *   same movie is rejected.
 * - When `tmdbId` is provided, movie metadata is fetched from TMDb and the
 *   movie row is upserted; otherwise a lightweight row is created from the
 *   title (with any uploaded poster/video attached for custom entries).
 */
export async function createRecommendation(input: CreateRecommendationInput) {
  if (!input.tmdbId && !input.movieTitle) {
    throw new RecommendationError(
      "Provide a movie title or TMDb ID.",
      400,
    );
  }

  if (!assertUploadPath(input.posterUrl)) {
    throw new RecommendationError("Invalid poster upload path.", 400);
  }
  if (!assertUploadPath(input.videoUrl)) {
    throw new RecommendationError("Invalid video upload path.", 400);
  }

  let movieId: string;

  if (input.tmdbId) {
    const movie = await upsertMovieFromTmdb(input.tmdbId);
    movieId = movie.id;
  } else {
    const existing = await prisma.movies.findFirst({
      where: { title: { equals: input.movieTitle! } },
    });
    if (existing) {
      // Reuse the existing movie row, but attach this submission's freshly
      // uploaded media so the recommender's art is actually shown — and the
      // just-written upload is referenced instead of orphaned on disk.
      movieId = existing.id;
      if (input.posterUrl || input.videoUrl) {
        await prisma.movies.update({
          where: { id: existing.id },
          data: {
            posterUrl: input.posterUrl ?? existing.posterUrl,
            videoUrl: input.videoUrl ?? existing.videoUrl,
          },
        });
      }
    } else {
      const movie = await prisma.movies.create({
        data: {
          title: input.movieTitle!,
          posterUrl: input.posterUrl ?? null,
          videoUrl: input.videoUrl ?? null,
          isCustom: true,
        },
      });
      movieId = movie.id;
    }
  }

  const duplicate = await prisma.recommendation.findFirst({
    where: {
      movieId,
      status: { in: ["PENDING", "APPROVED"] },
    },
  });

  if (duplicate) {
    throw new RecommendationError("This movie has already been submitted.");
  }

  return prisma.recommendation.create({
    data: {
      movieId,
      name: input.name.trim(),
      department: input.department.trim(),
      reason: input.reason?.trim() || null,
      status: "PENDING",
    },
    include: { movie: true },
  });
}

/**
 * Public recommendations: only the current round is exposed (pending awaiting
 * approval and approved ready for the next event). Rejected and archived recs
 * are never returned to public callers.
 */
export async function listRecommendations() {
  return prisma.recommendation.findMany({
    where: { status: { in: ["PENDING", "APPROVED"] } },
    orderBy: { createdAt: "desc" },
    include: { movie: true },
  });
}

/** All recommendations regardless of status — admin moderation only. */
export async function listRecommendationsAll() {
  return prisma.recommendation.findMany({
    orderBy: { createdAt: "desc" },
    include: { movie: true },
  });
}

export async function setRecommendationStatus(
  id: string,
  status: RecommendationStatus,
) {
  const exists = await prisma.recommendation.findUnique({ where: { id } });
  if (!exists) return null;

  // ARCHIVED is system-managed: recs are archived when an event opens or
  // closes. Refuse manual transitions to/from it so the moderation queue can't
  // be tampered with (e.g. resurrecting an already-processed suggestion).
  if (exists.status === "ARCHIVED" || status === "ARCHIVED") {
    throw new RecommendationError("Archived recommendations cannot be edited.");
  }

  return prisma.recommendation.update({
    where: { id },
    data: { status },
    include: { movie: true },
  });
}

export async function deleteRecommendation(id: string) {
  const exists = await prisma.recommendation.findUnique({ where: { id } });
  if (!exists) return false;
  await prisma.recommendation.delete({ where: { id } });
  return true;
}
