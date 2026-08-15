import type { LucideIcon } from "lucide-react";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-white/10 py-16 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-surface-light">
        <Icon className="size-6 text-muted" />
      </div>
      <div>
        <p className="font-medium text-text">{title}</p>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
    </div>
  );
}
