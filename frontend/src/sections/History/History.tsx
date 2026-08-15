import { useMemo } from "react";
import { Calendar, Clapperboard, History as HistoryIcon, Star } from "lucide-react";
import { useHistory, useEventMemories } from "@/hooks/useCineVote";
import { Badge } from "@/components/ui/Badge";
import { MemoriesGallery } from "@/components/EventMemories/EventMemories";

export function History() {
  const { data: winners, isLoading } = useHistory();
  const { data: allMemories } = useEventMemories();

  const memoriesByEvent = useMemo(() => {
    const map = new Map<string, typeof allMemories>();
    for (const memory of allMemories ?? []) {
      const list = map.get(memory.eventId) ?? [];
      list.push(memory);
      map.set(memory.eventId, list);
    }
    return map;
  }, [allMemories]);

  return (
    <section
      id="history"
      className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
    >
      <div className="mb-10">
        <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-rating">
          <Clapperboard className="size-4" /> The Archives
        </p>
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Previous Movie Nights
        </h2>
        <p className="mt-1 max-w-xl text-muted">
          A look back at what we&apos;ve watched — and the nights the community
          preserved on film.
        </p>
        <div
          aria-hidden
          className="mt-5 h-px w-full bg-gradient-to-r from-rating/40 via-white/10 to-transparent"
        />
      </div>

      {isLoading ? (
        <p className="text-muted">Loading history…</p>
      ) : winners?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {winners.map((winner) => (
            <div
              key={winner.id}
              className="overflow-hidden rounded-card border border-white/5 bg-surface p-5 transition-colors duration-300 hover:border-rating/30"
            >
              <div className="flex gap-4">
                <div className="w-20 shrink-0 overflow-hidden rounded-lg bg-surface-light sm:w-24">
                  {winner.posterUrl ? (
                    <img
                      src={winner.posterUrl}
                      alt={`${winner.movieTitle} poster`}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[2/3] size-full object-cover"
                    />
                  ) : (
                    <div className="grid aspect-[2/3] size-full place-items-center p-1 text-center text-[10px] leading-tight text-muted">
                      {winner.movieTitle}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted">
                    {winner.eventTitle}
                  </p>
                  <p className="mt-1 font-display text-lg font-bold">
                    {winner.movieTitle}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-rating">
                      <HistoryIcon className="size-4" />
                      {winner.votes} votes
                    </span>
                    {typeof winner.rating === "number" && (
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Star className="size-3.5 fill-rating text-rating" />
                        {winner.rating.toFixed(1)}
                      </span>
                    )}
                    {winner.genre && <Badge>{winner.genre}</Badge>}
                  </div>
                  {winner.watchDate && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                      <Calendar className="size-4" />
                      {new Date(winner.watchDate).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  )}
                  {winner.recommendedBy && (
                    <p className="mt-1 text-xs text-muted">
                      Recommended by{" "}
                      <span className="font-medium text-text">
                        {winner.recommendedBy}
                      </span>
                      {winner.recommendedByDepartment && (
                        <> · {winner.recommendedByDepartment}</>
                      )}
                    </p>
                  )}
                </div>
              </div>
              <MemoriesGallery
                eventId={winner.eventId}
                eventTitle={winner.eventTitle}
                memories={memoriesByEvent.get(winner.eventId) ?? []}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted">No Movie Nights completed yet.</p>
      )}
    </section>
  );
}
