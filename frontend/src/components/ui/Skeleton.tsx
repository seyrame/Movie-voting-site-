import { forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface SkeletonProps {
  className?: string;
}

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className }, ref) => (
    <div
      ref={ref}
      aria-hidden
      className={cn("animate-pulse rounded-md bg-surface-light", className)}
    />
  ),
);

Skeleton.displayName = "Skeleton";
