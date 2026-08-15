import { useCountdown } from "@/hooks/useCountdown";
import { cn } from "@/utils/cn";

interface CountdownProps {
  target: Date;
  size?: "sm" | "lg";
}

const units = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" },
] as const;

export function Countdown({ target, size = "lg" }: CountdownProps) {
  const { days, hours, minutes, seconds, expired } = useCountdown(target);
  const values = { days, hours, minutes, seconds };

  if (expired) {
    return (
      <p
        className={cn(
          "font-medium text-rating",
          size === "lg" ? "text-lg" : "text-sm",
        )}
      >
        Voting has ended
      </p>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2",
        size === "lg" ? "sm:gap-4" : "sm:gap-2",
      )}
    >
      {units.map(({ key, label }) => (
        <div
          key={key}
          className={cn(
            "flex flex-col items-center rounded-card border border-white/10 bg-surface/60",
            size === "lg"
              ? "min-w-12 px-2.5 py-2 sm:min-w-16 sm:px-3"
              : "min-w-11 px-2 py-1",
          )}
        >
          <span
            className={cn(
              "font-display font-bold tabular-nums",
              size === "lg" ? "text-xl sm:text-2xl" : "text-base",
            )}
          >
            {String(values[key]).padStart(2, "0")}
          </span>
          <span
            className={cn(
              "text-muted",
              size === "lg" ? "text-[10px] sm:text-xs" : "text-[10px]",
            )}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
