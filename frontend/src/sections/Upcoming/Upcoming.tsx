import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useRecommendations } from "@/hooks/useCineVote";

export function Upcoming() {
  const { data: recommendations, isLoading } = useRecommendations();
  // Only the current round counts: pending (awaiting approval) and approved
  // (ready for the next event). Rejected and archived recs are hidden —
  // archived ones belonged to the previous round and are superseded.
  const visible = (recommendations ?? []).filter(
    (rec) => rec.status === "PENDING" || rec.status === "APPROVED",
  );

  return (
    <section
      id="upcoming"
      className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
    >
      <div className="mb-8">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Upcoming Recommendations
        </h2>
        <p className="mt-1 text-muted">
          Movies the community has suggested for the next Movie Night.
        </p>
      </div>

      {isLoading ? (
        <p className="text-muted">Loading recommendations…</p>
      ) : visible.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {visible.map((rec) => (
            <Card key={rec.id} hoverable className="overflow-hidden">
              <div className="aspect-[2/3] w-full bg-surface-light">
                {rec.movie.posterUrl && (
                  <img
                    src={rec.movie.posterUrl}
                    alt={`${rec.movie.title} poster`}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                )}
              </div>
              <div className="space-y-2 p-4">
                <h3 className="truncate font-display text-sm font-bold">
                  {rec.movie.title}
                </h3>
                <p className="text-xs text-muted">{rec.movie.genre}</p>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Badge variant="neutral">{rec.department}</Badge>
                  <span className="truncate">by {rec.name}</span>
                </div>
                {rec.reason && (
                  <p className="line-clamp-2 text-xs text-muted">
                    &ldquo;{rec.reason}&rdquo;
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-muted">No recommendations yet — be the first!</p>
      )}
    </section>
  );
}
