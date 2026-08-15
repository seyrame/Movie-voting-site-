import { useState } from "react";
import { BarChart3, Users, Vote } from "lucide-react";
import { useAdminAnalytics, useAdminEvents } from "@/hooks/useCineVote";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Badge } from "@/components/ui/Badge";
import type { AdminEvent } from "@/types";

const statusLabel: Record<string, string> = {
  UPCOMING: "Upcoming",
  ACTIVE: "Active",
  CLOSED: "Closed",
  COMPLETED: "Completed",
};

export function AnalyticsTab() {
  const { data: eventsData, isLoading: eventsLoading } = useAdminEvents();
  const events: AdminEvent[] = eventsData?.events ?? [];
  const [eventId, setEventId] = useState<string | undefined>(undefined);
  const { data, isLoading, isError } = useAdminAnalytics(eventId);

  const selected = eventId
    ? events.find((e) => e.id === eventId)
    : events.find((e) => e.status === "ACTIVE");

  if (eventsLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (events.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No events yet"
        description="Create an event to start collecting analytics."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold">Voting Analytics</h3>
          <p className="text-sm text-muted">
            Votes per movie and participant counts for an event.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Event</span>
          <select
            value={eventId ?? ""}
            onChange={(e) => setEventId(e.target.value || undefined)}
            className="rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-text focus:border-accent focus:outline-none"
          >
            <option value="">Current (active) event</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title} — {statusLabel[e.status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError || !data?.analytics?.event ? (
        <EmptyState
          icon={BarChart3}
          title="No data for this event"
          description="Analytics appear once the event has nominees and votes."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-white/5 bg-surface p-5">
              <Vote className="size-5 text-accent" />
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {data.analytics.totalVotes}
              </p>
              <p className="text-sm text-muted">Total votes</p>
            </div>
            <div className="rounded-card border border-white/5 bg-surface p-5">
              <Users className="size-5 text-accent" />
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {data.analytics.participants}
              </p>
              <p className="text-sm text-muted">Unique participants</p>
            </div>
            <div className="rounded-card border border-white/5 bg-surface p-5">
              <BarChart3 className="size-5 text-accent" />
              <p className="mt-2 font-display text-3xl font-bold tabular-nums">
                {data.analytics.votesPerMovie.length}
              </p>
              <p className="text-sm text-muted">Nominees</p>
            </div>
          </div>

          <div className="rounded-card border border-white/5 bg-surface p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display font-bold">
                {data.analytics.event.title}
              </h4>
              <Badge
                variant={selected?.status === "ACTIVE" ? "success" : "neutral"}
              >
                {statusLabel[data.analytics.event.status]}
              </Badge>
            </div>
            {data.analytics.votesPerMovie.length === 0 ? (
              <p className="text-sm text-muted">
                No nominees in this event yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.analytics.votesPerMovie.map((m) => {
                  const max = Math.max(
                    1,
                    ...data.analytics.votesPerMovie.map((x) => x.votes),
                  );
                  const pct = Math.round((m.votes / max) * 100);
                  return (
                    <li key={m.eventMovieId}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="truncate font-medium">{m.title}</span>
                        <span className="tabular-nums text-muted">
                          {m.votes} votes
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-light">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
