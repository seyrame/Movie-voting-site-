import { Leaderboard } from "@/components/Leaderboard/Leaderboard";
import { useEventData } from "@/hooks/useCineVote";

export function LeaderboardSection() {
  const { data, isLoading } = useEventData();
  const nominees = data?.nominees ?? [];

  return (
    <section id="leaderboard" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="mb-8 text-center">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Live Leaderboard
        </h2>
        <p className="mt-1 text-muted">Rankings update as votes come in.</p>
      </div>
      {isLoading ? (
        <p className="text-center text-muted">Loading leaderboard…</p>
      ) : (
        <Leaderboard movies={nominees} />
      )}
    </section>
  );
}
