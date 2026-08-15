import { Modal } from "@/components/ui/Modal";
import { useMovieTrailer } from "@/hooks/useCineVote";
import type { Movie } from "@/types";

/** Ensure the embed starts muted so browser autoplay policies don't block it. */
function withAutoplayMuted(embedUrl: string): string {
  try {
    const url = new URL(embedUrl);
    url.searchParams.set("mute", "1");
    return url.toString();
  } catch {
    return embedUrl;
  }
}

export interface TrailerModalProps {
  movie: Movie;
  onClose: () => void;
}

export function TrailerModal({ movie, onClose }: TrailerModalProps) {
  // Custom (uploaded) movies play their hosted clip directly; TMDb movies fetch
  // a trailer embed. The modal only mounts once opened, so the fetch fires here.
  const hasVideo = Boolean(movie.videoUrl);
  const { data, isLoading, isError } = useMovieTrailer(movie.tmdbId);

  return (
    <Modal
      open
      onClose={onClose}
      title={`${movie.title}${hasVideo ? "" : " — Trailer"}`}
      className="max-w-3xl"
    >
      {hasVideo ? (
        <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
          <video
            src={movie.videoUrl ?? undefined}
            controls
            autoPlay
            playsInline
            className="size-full"
          >
            Your browser doesn&apos;t support playing this clip.
          </video>
        </div>
      ) : isLoading ? (
        <div className="aspect-video w-full animate-pulse rounded-lg bg-surface-light" />
      ) : data?.trailerUrl ? (
        <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
          <iframe
            src={withAutoplayMuted(data.trailerUrl)}
            title={`${movie.title} trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="size-full"
          />
        </div>
      ) : (
        <p className="py-10 text-center text-sm text-muted">
          {isError
            ? "The trailer is currently unavailable. Try again later."
            : "No trailer is available for this movie."}
        </p>
      )}
    </Modal>
  );
}
