import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminApi,
  cinevoteApi,
  getAdminKey,
  type HistoryWinner,
  type SearchResult,
} from "@/services/cinevote";
import type {
  EventMemory,
  EventMovie,
  MovieEvent,
  Recommendation,
} from "@/types";
import {
  mockEvent,
  mockNominees,
  mockUpcoming,
  mockWinners,
} from "@/utils/mockData";

/**
 * All data hooks follow one rule: try the live API, and fall back to mock data
 * only in development when the API is unreachable (e.g. database not running yet).
 * In production the fallback is disabled so users never see fake events/movies —
 * they get a graceful empty state instead.
 */
const IS_DEV = process.env.NODE_ENV === "development";

function mockHistory(): HistoryWinner[] {
  return mockWinners.map((w, i) => ({
    id: `mock-history-${i}`,
    eventId: `mock-event-${i}`,
    eventTitle: w.eventTitle,
    movieTitle: w.movie.title,
    posterUrl: w.movie.posterUrl ?? null,
    votes: w.votes,
    watchDate: w.watchDate,
    genre: w.movie.genre,
    rating: w.movie.rating,
    recommendedBy: w.recommendedBy ?? null,
    recommendedByDepartment: w.recommendedByDepartment ?? null,
  }));
}

/** Sane empty/fallback event payload when the API is offline. */
function fallbackEvent(): {
  event: MovieEvent | null;
  nominees: EventMovie[];
  hasVoted: boolean;
} {
  return { event: mockEvent, nominees: mockNominees, hasVoted: false };
}

export function useEventData() {
  return useQuery({
    queryKey: ["event", "current"],
    queryFn: async (): Promise<{
      event: MovieEvent | null;
      nominees: EventMovie[];
      hasVoted: boolean;
    }> => {
      try {
        const res = await cinevoteApi.getCurrentEvent();
        // A reachable API returning no event is a legitimate empty state —
        // only fall back to demo data when the API itself is unreachable.
        return res.event
          ? { ...res.event, hasVoted: res.hasVoted }
          : { event: null, nominees: [], hasVoted: false };
      } catch {
        return IS_DEV ? fallbackEvent() : { event: null, nominees: [], hasVoted: false };
      }
    },
    staleTime: 30_000,
    retry: false,
  });
}

export function useRecommendations() {
  return useQuery({
    queryKey: ["recommendations"],
    queryFn: async (): Promise<Recommendation[]> => {
      try {
        const res = await cinevoteApi.getRecommendations();
        return res.recommendations;
      } catch {
        return IS_DEV ? mockUpcoming : [];
      }
    },
    staleTime: 30_000,
    retry: false,
  });
}

export function useHistory() {
  return useQuery({
    queryKey: ["history"],
    queryFn: async (): Promise<HistoryWinner[]> => {
      try {
        const res = await cinevoteApi.getHistory();
        return res.winners;
      } catch {
        return IS_DEV ? mockHistory() : [];
      }
    },
    // Keep in sync with the current-event cache so a freshly completed night's
    // winner doesn't lag behind the event status the Winner section sees.
    staleTime: 30_000,
    retry: false,
  });
}

export function useEventMemories() {
  return useQuery({
    queryKey: ["memories"],
    queryFn: async (): Promise<EventMemory[]> => {
      const res = await cinevoteApi.getEventMemories();
      return res.memories;
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function useCreateEventMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      ...body
    }: { eventId: string } & Parameters<
      typeof cinevoteApi.createEventMemory
    >[1]) => cinevoteApi.createEventMemory(eventId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
  });
}

export function useDeleteEventMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, memoryId }: { eventId: string; memoryId: string }) =>
      adminApi.deleteEventMemory(eventId, memoryId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["memories"] });
    },
  });
}

export function useSearchMovies() {
  return useMutation({
    mutationFn: (query: string): Promise<SearchResult[]> =>
      cinevoteApi.searchMovies(query).then((r) => r.results),
  });
}

/** Trailer embed URL for a movie (TMDb id), fetched only when enabled. */
export function useMovieTrailer(tmdbId: number | null) {
  return useQuery({
    queryKey: ["movie", "trailer", tmdbId],
    queryFn: () => cinevoteApi.getMovieTrailer(tmdbId!),
    enabled: typeof tmdbId === "number" && tmdbId > 0,
    staleTime: 24 * 60 * 60 * 1000,
    retry: false,
  });
}

export function useCreateRecommendation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cinevoteApi.createRecommendation,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      // An admin sitting on the moderation tab should see new submissions
      // without a manual refresh.
      void queryClient.invalidateQueries({
        queryKey: ["admin", "recommendations"],
      });
    },
  });
}

export function useCastVote() {
  const queryClient = useQueryClient();
  return useMutation({
    // Shared mutation key so every useVoting instance (FeaturedMovie,
    // CurrentMovies, Winner) sees the same in-flight state.
    mutationKey: ["vote"],
    mutationFn: (eventMovieId: string) => cinevoteApi.castVote(eventMovieId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}

export function useAdminEvents() {
  return useQuery({
    queryKey: ["admin", "events"],
    queryFn: () => adminApi.listEvents(),
    enabled: Boolean(getAdminKey()),
    staleTime: 15_000,
    retry: false,
  });
}

export function useAdminEventDetail(id: string | null) {
  return useQuery({
    queryKey: ["admin", "event", id],
    queryFn: () => adminApi.getEvent(id!),
    enabled: Boolean(id && getAdminKey()),
    staleTime: 15_000,
    retry: false,
  });
}

export function useAdminAnalytics(eventId?: string) {
  return useQuery({
    queryKey: ["admin", "analytics", eventId ?? "current"],
    queryFn: () => adminApi.getAnalytics(eventId),
    enabled: Boolean(getAdminKey()),
    staleTime: 15_000,
    retry: false,
  });
}

export function useAdminRecommendations() {
  return useQuery({
    queryKey: ["admin", "recommendations"],
    queryFn: async (): Promise<Recommendation[]> => {
      const res = await adminApi.listRecommendations();
      return res.recommendations;
    },
    enabled: Boolean(getAdminKey()),
    staleTime: 15_000,
    retry: false,
  });
}

export function useAdminCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.createEvent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}

export function useAdminUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: { id: string } & Parameters<typeof adminApi.updateEvent>[1]) =>
      adminApi.updateEvent(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "event"] });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
      // Opening/reopening voting archives the previous round's suggestions
      // server-side, and reopening rolls back the archived winner — refresh
      // the public "Upcoming Recommendations" and History sections.
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });
}

export function useAdminCloseEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.closeEvent(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "event"] });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
      // Closing archives the round's nomination recs server-side.
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });
}

export function useAdminAddMovies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, movieIds }: { id: string; movieIds: string[] }) =>
      adminApi.addMovies(id, movieIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "event"] });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}

export function useAdminRemoveMovie() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      eventMovieId,
    }: {
      eventId: string;
      eventMovieId: string;
    }) => adminApi.removeMovie(eventId, eventMovieId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "events"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "event"] });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}

export function useAdminSetRecommendationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "PENDING" | "APPROVED" | "REJECTED";
    }) => adminApi.setRecommendationStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "recommendations"],
      });
      // Approving/rejecting can change the current event's recommender
      // attribution (best-of source) used by the Recommend section.
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}

export function useAdminDeleteRecommendation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.deleteRecommendation(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "recommendations"],
      });
      void queryClient.invalidateQueries({ queryKey: ["event", "current"] });
    },
  });
}
