import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  backdropUrl,
  getMovieDetails,
  getMovieVideos,
  posterUrl,
  searchMovies,
  trailerEmbedUrl,
  type TMDbMovie,
} from "@/lib/services/tmdb.service";

export interface MovieCreateInput {
  tmdbId: number;
  title: string;
  overview?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  releaseDate?: Date | null;
  runtime?: number | null;
  rating?: number | null;
  genre?: string | null;
}

export function toMovieData(tmdb: TMDbMovie): MovieCreateInput {
  return {
    tmdbId: tmdb.id,
    title: tmdb.title,
    overview: tmdb.overview,
    posterUrl: posterUrl(tmdb.poster_path),
    backdropUrl: backdropUrl(tmdb.backdrop_path),
    releaseDate: tmdb.release_date ? new Date(tmdb.release_date) : null,
    runtime: tmdb.runtime,
    rating: tmdb.vote_average,
    genre: tmdb.genres?.map((g) => g.name).join(", ") || null,
  };
}

/** Upsert a movie from TMDb metadata by tmdbId (idempotent, avoids duplicates). */
export async function upsertMovieFromTmdb(tmdbId: number) {
  const tmdb = await getMovieDetails(tmdbId);
  return upsertMovie(toMovieData(tmdb));
}

/** Create or update a movie row from normalized data, keyed on tmdbId. */
export async function upsertMovie(data: MovieCreateInput) {
  const existing = await prisma.movies.findUnique({
    where: { tmdbId: data.tmdbId },
  });
  if (existing) {
    return prisma.movies.update({ where: { id: existing.id }, data });
  }
  try {
    return await prisma.movies.create({ data });
  } catch (err) {
    // Two concurrent submissions of the same movie can both pass the lookups
    // above; the unique tmdbId constraint is the source of truth. Re-fetch and
    // return the winner instead of failing the request.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const winner = await prisma.movies.findUnique({
        where: { tmdbId: data.tmdbId },
      });
      if (winner) return winner;
    }
    throw err;
  }
}

/** Search TMDb and return normalized results (frontend displays them). */
export async function searchAndReturn(
  query: string,
): Promise<MovieCreateInput[]> {
  const results = await searchMovies(query);
  return results.map(toMovieData);
}

/** Best YouTube trailer embed URL for a movie, or null when none exists. */
export async function getMovieTrailerUrl(
  tmdbId: number,
): Promise<string | null> {
  const videos = await getMovieVideos(tmdbId);
  const trailer =
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer") ??
    videos.find(
      (v) => v.site === "YouTube" && (v.type === "Teaser" || v.type === "Clip"),
    );
  return trailer ? trailerEmbedUrl(trailer) : null;
}
