import { useState } from "react";
import {
  CheckCircle2,
  ListChecks,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  useAdminDeleteRecommendation,
  useAdminRecommendations,
  useAdminSetRecommendationStatus,
} from "@/hooks/useCineVote";
import type { Recommendation, RecommendationStatus } from "@/types";

// Archived recs are hidden from moderation, so the admin can only move the
// remaining three statuses — matching the API's accepted values.
type ModeratableStatus = "PENDING" | "APPROVED" | "REJECTED";

const statusLabel: Record<RecommendationStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  ARCHIVED: "Archived",
};

const statusVariant: Record<
  RecommendationStatus,
  "neutral" | "success" | "accent"
> = {
  PENDING: "neutral",
  APPROVED: "success",
  REJECTED: "accent",
  ARCHIVED: "neutral",
};

export function RecommendationsTab() {
  const { data, isLoading } = useAdminRecommendations();
  const { mutateAsync: setStatus } = useAdminSetRecommendationStatus();
  const { mutateAsync: remove } = useAdminDeleteRecommendation();
  const [filter, setFilter] = useState<RecommendationStatus | "ALL">("ALL");
  const [notice, setNotice] = useState<string | null>(null);

  // Archived recs are the previous round's — already processed — so they stay
  // out of the moderation list and let a fresh round of suggestions take over.
  const all = (data ?? []).filter((r) => r.status !== "ARCHIVED");
  const list = filter === "ALL" ? all : all.filter((r) => r.status === filter);

  const handleSetStatus = async (id: string, status: ModeratableStatus) => {
    setNotice(null);
    try {
      await setStatus({ id, status });
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Failed to update the recommendation. Check that the backend is running.",
      );
    }
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    try {
      await remove(id);
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Failed to delete the recommendation. Check that the backend is running.",
      );
    }
  };

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (all.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="No recommendations yet"
        description="Community submissions will appear here for moderation."
      />
    );
  }

  const counts = all.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] ?? 0) + 1;
    return acc;
  }, {});

  const filters: Array<RecommendationStatus | "ALL"> = [
    "ALL",
    "PENDING",
    "APPROVED",
    "REJECTED",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold">Recommendations</h3>
          <p className="text-sm text-muted">
            Approve suggestions to make them votable in a future event.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                filter === f
                  ? "bg-accent text-white"
                  : "bg-surface-light/50 text-muted hover:text-text"
              }`}
            >
              {f === "ALL" ? "All" : statusLabel[f]}
              {f !== "ALL" && (
                <span className="ml-1 text-xs opacity-70">
                  {counts[f] ?? 0}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent">
          {notice}
        </p>
      )}

      {list.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={`No ${filter === "ALL" ? "" : filter.toLowerCase()} recommendations`}
          description="Try another filter."
        />
      ) : (
        <ul className="space-y-3">
          {list.map((rec) => (
            <RecommendationRow
              key={rec.id}
              rec={rec}
              onSetStatus={(status) => handleSetStatus(rec.id, status)}
              onDelete={() => handleDelete(rec.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RecommendationRow({
  rec,
  onSetStatus,
  onDelete,
}: {
  rec: Recommendation;
  onSetStatus: (status: ModeratableStatus) => void;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <li className="flex items-center gap-4 rounded-card border border-white/5 bg-surface p-4">
      {rec.movie.posterUrl ? (
        <img
          src={rec.movie.posterUrl}
          alt=""
          className="size-14 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-surface-light text-muted">
          <ListChecks className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="truncate font-display font-bold">{rec.movie.title}</h4>
          {rec.movie.isCustom && <Badge variant="rating">Custom</Badge>}
          {rec.movie.videoUrl && (
            <Badge variant="neutral">
              <Video className="size-3" /> Video
            </Badge>
          )}
          <Badge variant={statusVariant[rec.status]}>
            {statusLabel[rec.status]}
          </Badge>
        </div>
        <p className="mt-0.5 truncate text-sm text-muted">
          {rec.name} · {rec.department}
        </p>
        {rec.reason && (
          <p className="mt-1 line-clamp-2 text-sm text-muted">
            &ldquo;{rec.reason}&rdquo;
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row">
        {rec.status !== "APPROVED" && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onSetStatus("APPROVED")}
          >
            <CheckCircle2 className="size-4" /> Approve
          </Button>
        )}
        {rec.status !== "REJECTED" && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onSetStatus("REJECTED")}
          >
            <XCircle className="size-4" /> Reject
          </Button>
        )}
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                onDelete();
                setConfirmDelete(false);
              }}
            >
              Confirm
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${rec.movie.title}`}
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
    </li>
  );
}
