import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Star,
  Vote,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useEventData, useMovieTrailer } from "@/hooks/useCineVote";
import type { EventMovie } from "@/types";

/** Turn a YouTube embed URL into a normal watch URL for the "open" link. */
function youtubeWatchUrl(embedUrl: string): string | null {
  try {
    const key = new URL(embedUrl).pathname.split("/").pop();
    return key ? `https://www.youtube.com/watch?v=${key}` : null;
  } catch {
    return null;
  }
}

/**
 * "Trailer Stage" — a cinematic theater for the current nominees. The
 * front-runner is featured by default; the screen auto-plays (muted, per
 * browser autoplay rules) with an unmute toggle, prev/next cycling and a
 * poster rail. TMDb-backed movies fetch a trailer; custom submissions play
 * their uploaded clip directly.
 */
export function Trailers() {
  const { data } = useEventData();

  const playable = useMemo(() => {
    const nominees = data?.nominees ?? [];
    return nominees
      .filter(
        (n): n is EventMovie =>
          (typeof n.movie.tmdbId === "number" && n.movie.tmdbId > 0) ||
          Boolean(n.movie.videoUrl),
      )
      .sort((a, b) => b.votes - a.votes);
  }, [data]);

  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const safeIndex = playable.length === 0 ? 0 : index % playable.length;
  const current = playable[safeIndex];
  const isCustomVideo = Boolean(current?.movie.videoUrl);

  const {
    data: trailer,
    isLoading,
    isError,
    refetch,
  } = useMovieTrailer(isCustomVideo ? null : (current?.movie.tmdbId ?? null));

  useEffect(() => {
    setLoaded(false);
  }, [current?.movie.id]);

  const src = useMemo(() => {
    if (isCustomVideo) return null;
    if (!trailer?.trailerUrl) return null;
    try {
      const url = new URL(trailer.trailerUrl);
      url.searchParams.set("autoplay", "1");
      // Keep the mute param stable per trailer: rewriting src on an iframe
      // reloads it, so a mute toggle would restart the trailer mid-watch.
      url.searchParams.set("mute", "1");
      url.searchParams.set("playsinline", "1");
      return url.toString();
    } catch {
      return trailer.trailerUrl;
    }
  }, [trailer, isCustomVideo]);

  if (playable.length === 0 || !current) return null;

  const cycle = (delta: number) =>
    setIndex((i) => (i + delta + playable.length) % playable.length);
  const watchUrl = isCustomVideo
    ? current.movie.videoUrl ?? null
    : trailer?.trailerUrl
      ? youtubeWatchUrl(trailer.trailerUrl)
      : null;
  const releaseYear = current.movie.releaseDate
    ? new Date(current.movie.releaseDate).getFullYear()
    : null;

  return (
    <section
      id="trailers"
      className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
    >
      <div className="mb-8">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-rating">
          CineVote Theater
        </p>
        <h2 className="font-display text-2xl font-bold sm:text-3xl">
          Trailer Stage
        </h2>
        <p className="mt-1 max-w-xl text-muted">
          Watch the current nominees in preview before you cast your vote.
        </p>
      </div>

      <div className="relative">
        {/* Ambient gold glow bleeding out behind the screen. */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-8 rounded-[3rem] bg-[radial-gradient(ellipse_at_center,rgba(245,197,24,0.10),rgba(229,9,20,0.06)_45%,transparent_70%)] blur-2xl"
        />

        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black shadow-[0_25px_80px_-20px_rgba(245,197,24,0.25)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(229,9,20,0.12),transparent_65%)]"
          />

          <div className="relative aspect-video w-full overflow-hidden bg-background">
            {isCustomVideo ? (
              <video
                key={current.movie.id}
                src={current.movie.videoUrl ?? undefined}
                controls
                autoPlay
                muted={muted}
                playsInline
                onLoadedData={() => setLoaded(true)}
                onError={() => setLoaded(true)}
                className="absolute inset-0 size-full object-contain"
              />
            ) : (
              src && (
                <iframe
                  key={current.movie.tmdbId}
                  src={src}
                  title={`${current.movie.title} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  onLoad={() => setLoaded(true)}
                  className="absolute inset-0 size-full"
                />
              )
            )}

            {!loaded && (
              <div className="absolute inset-0 grid place-items-center bg-background">
                {isCustomVideo ? (
                  <div className="flex flex-col items-center gap-3 text-muted">
                    <div className="size-10 animate-spin rounded-full border-2 border-rating border-t-transparent" />
                    <span className="text-sm">Loading clip…</span>
                  </div>
                ) : isLoading ? (
                  <div className="flex flex-col items-center gap-3 text-muted">
                    <div className="size-10 animate-spin rounded-full border-2 border-rating border-t-transparent" />
                    <span className="text-sm">Loading trailer…</span>
                  </div>
                ) : isError ? (
                  <div className="flex flex-col items-center gap-3 px-4 text-center">
                    <Film className="size-10 text-muted" />
                    <p className="text-sm text-muted">
                      The trailer is currently unavailable.
                    </p>
                    <button
                      type="button"
                      onClick={() => void refetch()}
                      className="rounded-full border border-white/15 px-4 py-1.5 text-sm text-text transition-colors hover:border-accent hover:bg-accent"
                    >
                      Try again
                    </button>
                  </div>
                ) : src ? (
                  <div className="size-full animate-pulse bg-gradient-to-br from-surface-light to-surface" />
                ) : (
                  <div className="flex flex-col items-center gap-2 px-4 text-center">
                    <Film className="size-10 text-muted" />
                    <p className="text-sm text-muted">
                      No trailer available for this movie.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom gradient overlay with the now-playing metadata. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-4 pb-4 pt-16 sm:px-6">
            <div className="flex items-end justify-between gap-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.movie.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="min-w-0"
                >
                  <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-rating">
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-rating opacity-75" />
                      <span className="relative inline-flex size-2 rounded-full bg-rating" />
                    </span>
                    Now Playing
                  </p>
                  <h3 className="mt-1 truncate font-display text-xl font-bold sm:text-2xl">
                    {current.movie.title}
                  </h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted sm:text-sm">
                    {releaseYear && <span>{releaseYear}</span>}
                    {current.movie.genre && (
                      <span className="truncate">{current.movie.genre}</span>
                    )}
                    {typeof current.movie.rating === "number" &&
                      current.movie.rating > 0 && (
                        <span className="inline-flex items-center gap-1 text-rating">
                          <Star className="size-3.5 fill-rating" />
                          {current.movie.rating.toFixed(1)}
                        </span>
                      )}
                    <span className="inline-flex items-center gap-1">
                      <Vote className="size-3.5" />
                      {current.votes} votes
                    </span>
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="pointer-events-auto flex shrink-0 items-center gap-2">
                {/* The mute toggle can't work on a YouTube iframe without
                    reloading it (which restarts the trailer), so it's only
                    offered for custom clips that support it natively. */}
                {isCustomVideo && (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Unmute clip" : "Mute clip"}
                    className="grid size-9 place-items-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition-colors hover:border-accent hover:bg-accent"
                  >
                    {muted ? (
                      <VolumeX className="size-4" />
                    ) : (
                      <Volume2 className="size-4" />
                    )}
                  </button>
                )}
                {watchUrl && (
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={
                      isCustomVideo
                        ? `Watch ${current.movie.title} clip`
                        : `Watch ${current.movie.title} on YouTube`
                    }
                    className="grid size-9 place-items-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition-colors hover:border-accent hover:bg-accent"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Prev / next cycling around the stage. */}
        {playable.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => cycle(-1)}
              aria-label="Previous trailer"
              className="absolute left-2 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/50 text-white backdrop-blur transition-colors hover:border-accent hover:bg-accent sm:left-5 sm:size-11"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => cycle(1)}
              aria-label="Next trailer"
              className="absolute right-2 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-black/50 text-white backdrop-blur transition-colors hover:border-accent hover:bg-accent sm:right-5 sm:size-11"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>

      {/* Poster rail to jump straight to a movie. */}
      <div className="mt-6">
        <div className="flex gap-3 overflow-x-auto pb-2">
          {playable.map((movie, i) => {
            const active = i === safeIndex;
            const poster =
              movie.movie.posterUrl ??
              movie.movie.backdropUrl ??
              `https://placehold.co/200x300?text=${encodeURIComponent(
                movie.movie.title,
              )}`;
            return (
              <button
                key={movie.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Play trailer for ${movie.movie.title}`}
                aria-pressed={active}
                className={cn(
                  "group relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-xl border transition-all duration-300 sm:w-28",
                  active
                    ? "border-rating shadow-[0_0_24px_-6px_rgba(245,197,24,0.7)]"
                    : "border-white/10 opacity-60 hover:opacity-100",
                )}
              >
                <img
                  src={poster}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                {active && (
                  <span className="absolute inset-x-0 bottom-0 bg-rating px-2 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-black">
                    Now Playing
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
