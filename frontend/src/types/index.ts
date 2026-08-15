export type EventStatus = "UPCOMING" | "ACTIVE" | "CLOSED" | "COMPLETED";

export type MemoryKind = "IMAGE" | "VIDEO";

export type RecommendationStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "ARCHIVED";

export interface Movie {
  id: string;
  // Null for movies created from a manual title or custom upload (no TMDb match).
  tmdbId: number | null;
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  overview?: string | null;
  releaseDate?: string | null;
  runtime?: number | null;
  rating?: number | null;
  genre?: string | null;
  // Uploaded clip for custom (non-TMDb) movies; shown in place of a TMDb trailer.
  videoUrl?: string | null;
  // True for community-submitted original movies (student films etc.).
  isCustom?: boolean;
}

export interface Recommendation {
  id: string;
  movie: Movie;
  name: string;
  department: string;
  reason?: string | null;
  status: RecommendationStatus;
  createdAt: string;
}

export interface MovieEvent {
  id: string;
  title: string;
  description?: string | null;
  votingStart?: string | null;
  votingEnd?: string | null;
  watchDate?: string | null;
  status: EventStatus;
  createdAt: string;
}

export interface EventMovie {
  id: string;
  eventId: string;
  movie: Movie;
  votes: number;
  recommendedBy?: string | null;
  recommendedByDepartment?: string | null;
}

export interface AdminEvent {
  id: string;
  title: string;
  description?: string | null;
  votingStart?: string | null;
  votingEnd?: string | null;
  watchDate?: string | null;
  status: EventStatus;
  createdAt: string;
  movieCount: number;
  totalVotes: number;
  movieIds: string[];
}

export interface AdminEventDetail {
  id: string;
  title: string;
  description?: string | null;
  votingStart?: string | null;
  votingEnd?: string | null;
  watchDate?: string | null;
  status: EventStatus;
  createdAt: string;
  eventMovies: Array<{
    id: string;
    movie: Movie;
    votes: number;
  }>;
}

export interface EventAnalytics {
  event: {
    id: string;
    title: string;
    status: EventStatus;
    votingEnd?: string | null;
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

/** A community photo/video shared from a past Movie Night. */
export interface EventMemory {
  id: string;
  eventId: string;
  kind: MemoryKind;
  url: string;
  caption?: string | null;
  name?: string | null;
  createdAt: string;
}
