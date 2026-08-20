import { motion } from "framer-motion";
import { Calendar, Clapperboard, PartyPopper } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Confetti } from "@/components/Confetti/Confetti";
import { useHistory, useEventData } from "@/hooks/useCineVote";
import { useVoting } from "@/hooks/useVoting";

export function Winner() {
  const { data: history } = useHistory();
  const { data: eventData } = useEventData();
  const { votingEnded } = useVoting();

  const event = eventData?.event;
  const nominees = eventData?.nominees ?? [];
  const leader = [...nominees].sort((a, b) => b.votes - a.votes)[0];
  const latest = history?.[0];

  const isActive = event?.status === "ACTIVE";
  // Only crown + celebrate a winner the moment the current night is COMPLETED.
  // While an UPCOMING event is previewed (or between events) there's no fresh
  // winner — falling back to `latest` there would show a stale banner and run
  // the infinite confetti animation on every page load until the next event.
  const justCompleted = event?.status === "COMPLETED";
  // Only announce a winner when the completed event matches the latest archived
  // winner. History can lag the current-event refetch (different cache windows),
  // and showing the *previous* night's winner during the close transition would
  // be wrong — wait for history to catch up instead.
  const announced =
    justCompleted && latest && latest.eventId === event?.id ? latest : null;
  const leadingMovie = isActive && leader ? leader.movie : null;

  if (!announced && !leadingMovie) {
    return null;
  }

  const title = announced?.movieTitle ?? leadingMovie?.title;
  const genre = announced?.genre ?? leadingMovie?.genre ?? null;

  return (
    <section
      id="winner"
      className="relative mx-auto max-w-4xl px-4 py-16 sm:px-6"
      aria-label={
        announced
          ? "Movie night winner announcement"
          : "Currently leading movie"
      }
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-card border border-rating/30 bg-gradient-to-b from-surface-light to-surface"
      >
        {announced && <Confetti />}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(245,197,24,0.15),transparent_60%)]"
        />
        <div className="relative z-10 flex flex-col items-center gap-4 p-8 text-center sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-rating/40 bg-rating/10 px-4 py-1.5 text-sm font-semibold text-rating">
            <PartyPopper className="size-4" />
            {announced ? "Movie Night Winner" : "Currently Leading"}
          </span>

          <Clapperboard className="size-10 text-rating" />

          <h2 className="break-words font-display text-3xl font-extrabold sm:text-5xl">
            {title}
          </h2>

          {announced ? (
            <>
              <p className="flex flex-wrap items-center justify-center gap-x-2 text-muted">
                <span className="font-semibold text-rating tabular-nums">
                  {announced.votes} votes
                </span>
                <span>· {announced.eventTitle}</span>
              </p>
              {announced.watchDate && (
                <p className="inline-flex items-center gap-1.5 text-sm text-muted">
                  <Calendar className="size-4" />
                  Watch on{" "}
                  <span className="font-medium text-text">
                    {new Date(announced.watchDate).toLocaleDateString(
                      undefined,
                      {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      },
                    )}
                  </span>
                </p>
              )}
              {announced.recommendedBy && (
                <p className="text-sm text-muted">
                  Recommended by{" "}
                  <span className="font-medium text-text">
                    {announced.recommendedBy}
                  </span>
                  {announced.recommendedByDepartment && (
                    <> · {announced.recommendedByDepartment}</>
                  )}
                </p>
              )}
            </>
          ) : (
            <p className="text-muted">
              {votingEnded ? (
                <>
                  <span className="font-semibold text-rating tabular-nums">
                    {leader?.votes ?? 0} votes
                  </span>{" "}
                  — voting has ended for this event.
                </>
              ) : (
                <>
                  {leader?.votes ?? 0} votes so far — cast yours before the
                  countdown ends!
                </>
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="rating">{announced ? "Winner" : "Leading"}</Badge>
            {genre && <Badge>{genre}</Badge>}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
