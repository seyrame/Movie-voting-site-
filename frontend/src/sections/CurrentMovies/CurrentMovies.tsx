import { Keyboard, Navigation, Pagination, A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { MovieCard } from "@/components/MovieCard/MovieCard";
import { useEventData } from "@/hooks/useCineVote";
import { useVoting } from "@/hooks/useVoting";

export function CurrentMovies() {
  const { data, isLoading } = useEventData();
  const { hasVoted, votingEnded, votingOpen, isPending, voteError, castVote } =
    useVoting();
  const nominees = data?.nominees ?? [];
  const event = data?.event;

  if (isLoading) {
    return (
      <section
        id="nominees"
        className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
      >
        <p className="text-muted">Loading nominees…</p>
      </section>
    );
  }

  const notStarted =
    !!event?.votingStart && new Date(event.votingStart).getTime() > Date.now();
  const closed = event?.status === "COMPLETED" || event?.status === "CLOSED";
  const notOpen = !votingEnded && (event?.status !== "ACTIVE" || notStarted);

  return (
    <section
      id="nominees"
      className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
    >
      <div className="mb-8 flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Current Nominees
        </h2>
        <p className="text-muted">
          Vote for your favourite movie before the countdown ends.
        </p>
        {votingEnded && (
          <p className="mt-2 text-sm font-medium text-rating">
            Voting has ended for this event.
          </p>
        )}
        {notOpen && !closed && (
          <p className="mt-2 text-sm font-medium text-muted">
            Voting is not open for this event yet.
          </p>
        )}
        {closed && (
          <p className="mt-2 text-sm font-medium text-muted">
            Voting is over for this event — see the winner above.
          </p>
        )}
        {hasVoted && (
          <p className="mt-2 text-sm font-medium text-rating">
            You&apos;ve already voted in this event.
          </p>
        )}
        {voteError && (
          <p
            role="status"
            aria-live="polite"
            className="mt-2 text-sm font-medium text-accent"
          >
            {voteError}
          </p>
        )}
      </div>

      {nominees.length > 0 ? (
        <Swiper
          modules={[Navigation, Pagination, Keyboard, A11y]}
          navigation
          pagination={{ clickable: true }}
          keyboard={{ enabled: true }}
          spaceBetween={16}
          slidesPerView={1.15}
          breakpoints={{
            480: { slidesPerView: 2 },
            768: { slidesPerView: 3 },
            1024: { slidesPerView: 4 },
            1280: { slidesPerView: 5 },
          }}
          className="cinevote-swiper pb-11"
        >
          {nominees.map((item, index) => (
            <SwiperSlide key={item.id} className="h-auto">
              <MovieCard
                movie={item.movie}
                votes={item.votes}
                rank={index + 1}
                name={item.recommendedBy ?? "Community"}
                department={item.recommendedByDepartment ?? "CineVote"}
                reason={item.movie.overview}
                hasVoted={hasVoted}
                isVoting={isPending}
                showVoteButton={votingOpen}
                onVote={() => void castVote(item.id)}
                className="h-full"
              />
            </SwiperSlide>
          ))}
        </Swiper>
      ) : (
        <p className="text-muted">No nominees for this event yet.</p>
      )}
    </section>
  );
}
