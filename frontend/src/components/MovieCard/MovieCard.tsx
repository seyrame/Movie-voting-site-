import { useState } from "react";
import { motion } from "framer-motion";
import { Play, Star, Vote } from "lucide-react";
import type { EventMovie, Movie } from "@/types";
import { cn } from "@/utils/cn";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { TrailerModal } from "@/components/TrailerModal/TrailerModal";

export interface MovieCardProps {
  movie: Movie;
  votes?: number;
  rank?: number;
  department?: string;
  name?: string;
  reason?: string | null;
  isVoting?: boolean;
  hasVoted?: boolean;
  showVoteButton?: boolean;
  onVote?: (movie: Movie) => void;
  className?: string;
}

function posterSrc(movie: Movie) {
  return (
    movie.posterUrl ??
    movie.backdropUrl ??
    "https://placehold.co/300x450?text=" + encodeURIComponent(movie.title)
  );
}

export function MovieCard({
  movie,
  votes = 0,
  rank,
  department,
  name,
  reason,
  isVoting = false,
  hasVoted = false,
  showVoteButton = true,
  onVote,
  className,
}: MovieCardProps) {
  const poster = posterSrc(movie);
  const showVote =
    showVoteButton && !hasVoted && !isVoting && typeof onVote === "function";

  // Playable when TMDb-backed (fetched trailer) OR a custom movie with an
  // uploaded clip.
  const trailerAvailable =
    Boolean(movie.videoUrl) ||
    (typeof movie.tmdbId === "number" && movie.tmdbId > 0);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const openTrailer = () => {
    if (trailerAvailable) setTrailerOpen(true);
  };

  return (
    <>
      <motion.article
        whileHover={{ y: -4 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        onClick={openTrailer}
        className={cn(
          "group relative overflow-hidden rounded-card border border-white/5 bg-surface shadow-sm",
          trailerAvailable && "cursor-pointer",
          className,
        )}
      >
        {typeof rank === "number" && rank > 0 && (
          <span className="absolute left-3 top-3 z-10 grid size-7 place-items-center rounded-full bg-accent font-display text-sm font-bold text-white shadow-lg">
            {rank}
          </span>
        )}

        <button
          type="button"
          onClick={openTrailer}
          disabled={!trailerAvailable}
          aria-label={
            trailerAvailable
              ? movie.videoUrl
                ? `Watch the clip for ${movie.title}`
                : `Watch the trailer for ${movie.title}`
              : undefined
          }
          className="relative block aspect-[2/3] w-full overflow-hidden"
        >
          <img
            src={poster}
            alt={`${movie.title} poster`}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          {trailerAvailable && (
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-12 place-items-center rounded-full bg-accent/90 text-white opacity-0 shadow-lg transition-opacity duration-300 group-hover:opacity-100">
                <Play className="size-5 fill-current" />
              </span>
            </span>
          )}
        </button>

        <div className="relative -mt-20 p-4">
          <h3 className="line-clamp-2 font-display text-base font-bold leading-tight">
            {movie.title}
            {movie.releaseDate && (
              <span className="ml-1.5 text-sm font-normal text-muted">
                {new Date(movie.releaseDate).getFullYear()}
              </span>
            )}
            {movie.isCustom && (
              <span className="ml-1.5 align-middle">
                <Badge variant="rating">Custom</Badge>
              </span>
            )}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {typeof movie.rating === "number" && movie.rating > 0 && (
              <span className="inline-flex items-center gap-1 text-sm text-rating">
                <Star className="size-3.5 fill-rating" />
                {movie.rating.toFixed(1)}
              </span>
            )}
            {movie.genre && (
              <span className="truncate text-xs text-muted">{movie.genre}</span>
            )}
          </div>

          <div className="mt-2 text-xs text-muted">
            <p className="line-clamp-2">{reason ?? movie.overview}</p>
            {(name || department) && (
              <p className="mt-1.5">
                {name && <span className="font-medium text-text">{name}</span>}
                {department && <span> · {department}</span>}
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-sm text-muted">
              <Vote className="size-4" />
              {votes}
            </span>
            {showVote && (
              <Button
                size="sm"
                onClick={(e) => {
                  // Don't let the vote click bubble up and open the trailer.
                  e.stopPropagation();
                  onVote(movie);
                }}
              >
                Vote
              </Button>
            )}
            {hasVoted && <Badge variant="success">Voted</Badge>}
          </div>
        </div>
      </motion.article>

      {trailerOpen && trailerAvailable && (
        <TrailerModal movie={movie} onClose={() => setTrailerOpen(false)} />
      )}
    </>
  );
}

// Re-export for convenience when a component only deals with EventMovie.
export type { EventMovie };
