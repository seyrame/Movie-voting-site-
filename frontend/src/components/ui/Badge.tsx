import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

type BadgeVariant = "accent" | "rating" | "neutral" | "success";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  accent: "bg-accent/15 text-accent border-accent/30",
  rating: "bg-rating/15 text-rating border-rating/30",
  neutral: "bg-surface-light/50 text-muted border-white/10",
  success: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
