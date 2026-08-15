import { Crown, Star, Vote } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEventData } from "@/hooks/useCineVote";
import { useVoting } from "@/hooks/useVoting";

export function FeaturedMovie() {
  const { data, isLoading } = useEventData();
  const event = data?.event;
  const nominees = data?.nominees ?? [];
  const leader = [...nominees].sort((a, b) => b.votes - a.votes)[0];
  const { hasVoted, votingEnded, votingOpen, isPending, voteError, castVote } =
    useVoting();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-screen-2xl px-4 py-10 text-muted">…</div>
    );
  }

  // "Currently Leading" only means something while voting is actually open.
  if (!leader || event?.status !== "ACTIVE") {
    return null;
  }

  const movie = leader.movie;

  return (
    <section
      id="featured"
      className="relative overflow-hidden rounded-card border border-white/5"
      aria-label="Currently leading movie"
    >
      <img
        src={
          movie.backdropUrl ??
          movie.posterUrl ??
          "https://placehold.co/1280x720/1a1a1a/ffffff?text=Movie"
        }
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/70 to-black/20" />

      <div className="relative z-10 max-w-2xl p-6 sm:p-10">
        <p className="inline-flex items-center gap-2 text-sm font-medium uppercase tracking-widest text-rating">
          <Crown className="size-4" /> Currently Leading
        </p>
        <h2 className="mt-2 break-words font-display text-3xl font-extrabold sm:text-5xl">
          {movie.title}
          {movie.releaseDate && (
            <span className="ml-2 text-xl font-normal text-muted">
              {new Date(movie.releaseDate).getFullYear()}
            </span>
          )}
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {typeof movie.rating === "number" && (
            <span className="inline-flex items-center gap-1 text-rating">
              <Star className="size-4 fill-rating" /> {movie.rating.toFixed(1)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-muted">
            <Vote className="size-4" /> {leader.votes} votes
          </span>
          <span className="text-muted">{movie.genre}</span>
        </div>
        <p className="mt-4 max-w-xl text-sm text-muted sm:text-base">
          {movie.overview ??
            "The community favourite this week. Cast your vote to help it win movie night."}
        </p>
        <div className="mt-6">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={hasVoted || isPending || !votingOpen}
            onClick={() => void castVote(leader.id)}
          >
            <Crown className="size-4" />
            {hasVoted
              ? "Voted"
              : votingEnded
                ? "Voting ended"
                : !votingOpen
                  ? "Voting not open"
                  : `Vote for ${movie.title}`}
          </Button>
          {voteError && (
            <p role="alert" className="mt-3 text-sm font-medium text-accent">
              {voteError}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
