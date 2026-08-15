import { CalendarClock } from "lucide-react";
import { Countdown } from "@/components/Countdown/Countdown";
import { useEventData } from "@/hooks/useCineVote";

export function CountdownSection() {
  const { data } = useEventData();
  const event = data?.event;

  // A countdown to "voting ends" is only meaningful while voting is open.
  if (!event || event.status !== "ACTIVE") return null;

  return (
    <section
      id="countdown"
      className="border-y border-white/5 bg-surface/40 py-10"
    >
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <p className="inline-flex items-center gap-2 text-sm uppercase tracking-widest text-muted">
          <CalendarClock className="size-4" /> {event.title} · Voting ends in
        </p>
        <div className="mt-4">
          {event.votingEnd ? (
            <Countdown target={new Date(event.votingEnd)} />
          ) : (
            <p className="text-muted">No active voting session.</p>
          )}
        </div>
        {event.watchDate && (
          <p className="mt-4 text-sm text-muted">
            Movie Night:{" "}
            <span className="font-medium text-text">
              {new Date(event.watchDate).toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}{" "}
              · 7:00 PM
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
