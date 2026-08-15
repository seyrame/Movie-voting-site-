import { AnimatePresence, motion } from "framer-motion";
import { Crown } from "lucide-react";
import type { EventMovie } from "@/types";
import { cn } from "@/utils/cn";

export interface LeaderboardProps {
  movies: EventMovie[];
  className?: string;
}

export function Leaderboard({ movies, className }: LeaderboardProps) {
  const sorted = [...movies].sort((a, b) => b.votes - a.votes);

  return (
    <ol className={cn("space-y-2", className)}>
      <AnimatePresence initial={false}>
        {sorted.map((item, index) => {
          const isLeader = index === 0;
          return (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.25 }}
              className={cn(
                "flex items-center justify-between gap-4 rounded-lg border border-white/5 bg-surface px-4 py-3",
                isLeader && "border-rating/30 bg-surface-light",
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-6 text-center font-display text-sm font-bold text-muted">
                  {index + 1}
                </span>
                {item.movie.posterUrl && (
                  <img
                    src={item.movie.posterUrl}
                    alt=""
                    aria-hidden
                    loading="lazy"
                    decoding="async"
                    className="h-12 w-9 shrink-0 rounded object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate font-medium">
                    {isLeader && (
                      <Crown className="size-4 shrink-0 text-rating" />
                    )}
                    <span className="truncate">{item.movie.title}</span>
                  </p>
                  <p className="truncate text-xs text-muted">
                    {item.movie.genre}
                  </p>
                </div>
              </div>
              <motion.span
                key={item.votes}
                initial={{ opacity: 0, scale: 1.3 }}
                animate={{ opacity: 1, scale: 1 }}
                className="shrink-0 font-display text-sm font-bold tabular-nums text-rating"
              >
                {item.votes} votes
              </motion.span>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
}
