import { Check } from "lucide-react";
import { cn } from "@/utils/cn";

export interface MoviePickerMovie {
  id: string;
  title: string;
  posterUrl?: string | null;
}

export interface MoviePickerProps {
  movies: MoviePickerMovie[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  className?: string;
}

/**
 * Horizontal-scrolling poster strip for picking movies (used by the admin
 * dashboard to add approved recommendations to an event). Clicking a poster
 * toggles its selection.
 */
export function MoviePicker({
  movies,
  selectedIds,
  onToggle,
  className,
}: MoviePickerProps) {
  return (
    <div className={cn("flex gap-3 overflow-x-auto pb-2", className)}>
      {movies.map((movie) => {
        const selected = selectedIds.includes(movie.id);
        return (
          <button
            key={movie.id}
            type="button"
            onClick={() => onToggle(movie.id)}
            aria-pressed={selected}
            aria-label={
              selected ? `Deselect ${movie.title}` : `Select ${movie.title}`
            }
            className={cn(
              "group relative w-24 shrink-0 overflow-hidden rounded-lg border text-left transition-colors",
              selected
                ? "border-accent ring-2 ring-accent"
                : "border-white/10 hover:border-white/30",
            )}
          >
            <div className="aspect-[2/3] w-full overflow-hidden bg-surface-light">
              {movie.posterUrl ? (
                <img
                  src={movie.posterUrl}
                  alt={`${movie.title} poster`}
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <div className="grid size-full place-items-center p-1 text-center text-[10px] leading-tight text-muted">
                  {movie.title}
                </div>
              )}
            </div>
            <span className="line-clamp-2 px-1.5 py-1 text-[11px] font-medium leading-tight">
              {movie.title}
            </span>
            {selected && (
              <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-accent text-white shadow">
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
