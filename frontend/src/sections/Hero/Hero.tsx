import { CalendarClock, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useEventData } from "@/hooks/useCineVote";

export function Hero() {
  const { data } = useEventData();
  const event = data?.event;

  return (
    <section
      id="home"
      className="relative flex min-h-[80svh] items-center justify-center overflow-hidden"
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(229,9,20,0.18),transparent_60%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_60%,#0b0b0b)]"
      />

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center">
        <p className="mb-3 text-sm font-medium uppercase tracking-[0.3em] text-rating">
          {event ? event.title : "Movie Night"}
        </p>
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
          Vote for the next movie{" "}
          <span className="text-accent">we watch together</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted">
          Recommend movies, vote for your favourites, and let the community
          decide what&apos;s on screen next.
        </p>
        {event?.watchDate && (
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
            <CalendarClock className="size-4" />
            Movie Night on{" "}
            <span className="font-medium text-text">
              {new Date(event.watchDate).toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </span>
          </p>
        )}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <Button href="#nominees" size="lg" className="w-full sm:w-auto">
            Start Voting
          </Button>
          <Button
            href="#recommend"
            variant="secondary"
            size="lg"
            className="w-full sm:w-auto"
          >
            Recommend a Movie
          </Button>
        </div>
      </div>

      <a
        href="#nominees"
        aria-label="Scroll to nominees"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 text-muted transition-colors hover:text-white"
      >
        <ChevronDown className="size-6 animate-bounce" />
      </a>
    </section>
  );
}
