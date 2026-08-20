import type {
  AdminEvent,
  AdminEventDetail,
  EventAnalytics,
  EventMemory,
  EventMovie,
  Movie,
  MovieEvent,
  Recommendation,
} from "@/types";
import { config } from "@/config/env";

export interface CurrentEventPayload {
  event: MovieEvent | null;
  nominees: EventMovie[];
}

export interface LeaderboardRow {
  rank: number;
  eventMovieId: string;
  movieId: string;
  title: string;
  votes: number;
  rating: number | null;
  isLeader?: boolean;
}

export interface HistoryWinner {
  id: string;
  eventId: string;
  eventTitle: string;
  movieTitle: string;
  posterUrl?: string | null;
  votes: number;
  watchDate: string;
  genre?: string | null;
  rating?: number | null;
  recommendedBy?: string | null;
  recommendedByDepartment?: string | null;
}

export interface SearchResult {
  tmdbId: number;
  title: string;
  overview?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  releaseDate?: string | null;
  runtime?: number | null;
  rating?: number | null;
  genre?: string | null;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  headers: Record<string, string> = {},
): Promise<T> {
  const res = await fetch(`${config.apiBaseUrl}${path}`, {
    headers: { "Content-Type": "application/json", ...headers },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep default message
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;

  return res.json() as Promise<T>;
}

export const cinevoteApi = {
  getCurrentEvent: () =>
    request<{ event: CurrentEventPayload | null; hasVoted: boolean }>(
      "/events/current",
    ),

  getHistory: () => request<{ winners: HistoryWinner[] }>("/events/history"),

  getLeaderboard: (eventId?: string) =>
    request<{ leaderboard: LeaderboardRow[] }>(
      `/events/leaderboard${eventId ? `?eventId=${eventId}` : ""}`,
    ),

  getRecommendations: () =>
    request<{ recommendations: Recommendation[] }>("/recommendations"),

  searchMovies: (query: string) =>
    request<{ results: SearchResult[] }>(
      `/movies/search?q=${encodeURIComponent(query)}`,
    ),

  getMovieTrailer: (tmdbId: number) =>
    request<{ trailerUrl: string | null }>(`/movies/${tmdbId}/trailer`),

  createRecommendation: (body: {
    tmdbId?: number | null;
    movieTitle?: string | null;
    name: string;
    department: string;
    reason?: string | null;
    posterUrl?: string | null;
    videoUrl?: string | null;
  }) =>
    request<{ recommendation: Recommendation }>("/recommendations", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  /** Upload a poster image or clip; returns the served URL to attach to a
   *  recommendation or memory. Admin-only (see POST /api/v1/uploads). The
   *  server issues a signed Supabase Storage URL; the file bytes are PUT there
   *  directly, so the returned public URL is safe to persist. */
  uploadFile: async (file: File) => {
    const res = await fetch(`${config.apiBaseUrl}/uploads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...adminHeaders(),
      },
      body: JSON.stringify({ type: file.type, size: file.size }),
    });
    if (!res.ok) {
      let message = `Upload failed (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) message = body.error;
      } catch {
        // keep default message
      }
      throw new ApiError(res.status, message);
    }
    const { uploadUrl, publicUrl } = (await res.json()) as {
      uploadUrl: string;
      publicUrl: string;
    };
    const put = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!put.ok) {
      throw new ApiError(put.status, `Upload failed (${put.status})`);
    }
    return publicUrl;
  },

  castVote: (eventMovieId: string) =>
    request<{ ok: true }>("/votes", {
      method: "POST",
      body: JSON.stringify({ eventMovieId }),
    }),

  /** Photos/videos shared from past (archived) Movie Nights, newest first. */
  getEventMemories: () =>
    request<{ memories: EventMemory[] }>("/events/memories"),

  createEventMemory: (
    eventId: string,
    body: { url: string; caption?: string | null; name?: string | null },
  ) =>
    request<{ memory: EventMemory }>(
      `/events/${eventId}/memories`,
      {
        method: "POST",
        body: JSON.stringify(body),
      },
      adminHeaders(),
    ),
};

const ADMIN_KEY_STORAGE = "cinevote_admin_key";

export function getAdminKey() {
  try {
    return sessionStorage.getItem(ADMIN_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function setAdminKey(key: string) {
  try {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
  } catch {
    // ignore storage failures
  }
}

export function clearAdminKey() {
  try {
    sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  } catch {
    // ignore storage failures
  }
}

function adminHeaders(): Record<string, string> {
  const key = getAdminKey();
  return key ? { "x-admin-key": key } : {};
}

export const adminApi = {
  verifyKey: () =>
    request<{ events: AdminEvent[] }>("/events", undefined, adminHeaders()),

  listEvents: () =>
    request<{ events: AdminEvent[] }>("/events", undefined, adminHeaders()),

  getEvent: (id: string) =>
    request<{ event: AdminEventDetail }>(
      `/events/${id}`,
      undefined,
      adminHeaders(),
    ),

  createEvent: (body: {
    title: string;
    description?: string | null;
    votingStart?: string | null;
    votingEnd?: string | null;
    watchDate?: string | null;
    movieIds?: string[];
  }) =>
    request<{ event: AdminEventDetail }>(
      "/events",
      {
        method: "POST",
        body: JSON.stringify(body),
      },
      adminHeaders(),
    ),

  updateEvent: (
    id: string,
    body: {
      title?: string;
      description?: string | null;
      votingStart?: string | null;
      votingEnd?: string | null;
      watchDate?: string | null;
      status?: MovieEvent["status"];
    },
  ) =>
    request<{ event: AdminEventDetail }>(
      `/events/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
      },
      adminHeaders(),
    ),

  closeEvent: (id: string) =>
    request<{
      event: AdminEventDetail;
      winner: { movieId: string; votes: number } | null;
    }>(
      `/events/${id}/close`,
      {
        method: "PATCH",
      },
      adminHeaders(),
    ),

  addMovies: (id: string, movieIds: string[]) =>
    request<{ event: AdminEventDetail }>(
      `/events/${id}/movies`,
      {
        method: "POST",
        body: JSON.stringify({ movieIds }),
      },
      adminHeaders(),
    ),

  removeMovie: (eventId: string, eventMovieId: string) =>
    request<void>(
      `/events/${eventId}/movies/${eventMovieId}`,
      { method: "DELETE" },
      adminHeaders(),
    ),

  getAnalytics: (eventId?: string) =>
    request<{ analytics: EventAnalytics }>(
      `/events/analytics${eventId ? `?eventId=${eventId}` : ""}`,
      undefined,
      adminHeaders(),
    ),

  setRecommendationStatus: (
    id: string,
    status: "PENDING" | "APPROVED" | "REJECTED",
  ) =>
    request<{ recommendation: Recommendation }>(
      `/recommendations/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
      adminHeaders(),
    ),

  listRecommendations: () =>
    request<{ recommendations: Recommendation[] }>(
      "/recommendations/admin",
      undefined,
      adminHeaders(),
    ),

  deleteRecommendation: (id: string) =>
    request<void>(
      `/recommendations/${id}`,
      {
        method: "DELETE",
      },
      adminHeaders(),
    ),

  /** Remove an inappropriate/off-topic memory (admin moderation). */
  deleteEventMemory: (eventId: string, memoryId: string) =>
    request<void>(
      `/events/${eventId}/memories/${memoryId}`,
      { method: "DELETE" },
      adminHeaders(),
    ),
};

// Re-export a Movie alias kept in sync with the API layer.
export type { Movie };
