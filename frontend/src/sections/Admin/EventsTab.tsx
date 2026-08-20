import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { MoviePicker } from "@/components/MoviePicker/MoviePicker";
import { EventMemoriesAdmin } from "./EventMemoriesAdmin";
import {
  useAdminAddMovies,
  useAdminCloseEvent,
  useAdminCreateEvent,
  useAdminEventDetail,
  useAdminEvents,
  useAdminRemoveMovie,
  useAdminUpdateEvent,
  useRecommendations,
} from "@/hooks/useCineVote";
import type { AdminEvent } from "@/types";

const statusLabel: Record<string, string> = {
  UPCOMING: "Upcoming",
  ACTIVE: "Active",
  CLOSED: "Closed",
  COMPLETED: "Completed",
};

const statusVariant: Record<string, "neutral" | "success" | "accent"> = {
  UPCOMING: "neutral",
  ACTIVE: "success",
  CLOSED: "accent",
  COMPLETED: "neutral",
};

export function EventsTab() {
  const { data, isLoading } = useAdminEvents();
  const events: AdminEvent[] = data?.events ?? [];
  const { data: recs } = useRecommendations();

  const approved = useMemo(
    () => (recs ?? []).filter((r) => r.status === "APPROVED"),
    [recs],
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [manageId, setManageId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold">Events</h3>
          <p className="text-sm text-muted">
            Create, open, close and archive Movie Nights.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" /> New Event
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No events yet"
          description="Create your first Movie Night to get started."
        />
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              approved={approved.map((r) => r.movie)}
              onManage={() => setManageId(event.id)}
            />
          ))}
        </div>
      )}

      <CreateEventModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      {manageId && (
        <ManageEventModal
          eventId={manageId}
          onClose={() => setManageId(null)}
        />
      )}
    </div>
  );
}

function EventRow({
  event,
  approved,
  onManage,
}: {
  event: AdminEvent;
  approved: { id: string; title: string; posterUrl?: string | null }[];
  onManage: () => void;
}) {
  const { mutateAsync: addMovies, isPending: adding } = useAdminAddMovies();
  const { mutateAsync: closeEvent, isPending: closing } = useAdminCloseEvent();
  const { mutateAsync: updateEvent, isPending: updating } =
    useAdminUpdateEvent();
  const [addingIds, setAddingIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const notAdded = approved.filter((m) => !event.movieIds.includes(m.id));

  const toggleAdding = (id: string) =>
    setAddingIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const handleOpen = async (isReopen = false) => {
    setNotice(null);
    // Reopening rolls back the archived winner AND clears every vote cast in
    // the completed round — a destructive, irreversible action. Ask first so a
    // misclick can't silently erase a night's result.
    if (
      isReopen &&
      !window.confirm(
        "Reopen this event for voting? This will remove the declared winner and erase all votes cast in the completed round.",
      )
    ) {
      return;
    }
    try {
      const existingEnd = event.votingEnd ? new Date(event.votingEnd) : null;
      await updateEvent({
        id: event.id,
        status: "ACTIVE",
        votingStart: new Date().toISOString(),
        // Keep a voting end the organizer already set; default to 3 days only
        // when the event doesn't have one — or when the existing one has
        // already lapsed (e.g. reopening an event that was auto-closed after
        // its window elapsed, which would otherwise be re-closed immediately).
        ...(existingEnd && existingEnd.getTime() > Date.now()
          ? {}
          : {
              votingEnd: new Date(
                Date.now() + 3 * 24 * 3600 * 1000,
              ).toISOString(),
            }),
      });
      setNotice({
        kind: "success",
        text: isReopen ? "Event reopened for voting." : "Voting opened.",
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to open voting. Check that the backend is running.",
      });
    }
  };

  const handleClose = async () => {
    setNotice(null);
    try {
      await closeEvent(event.id);
      setNotice({
        kind: "success",
        text: "Event closed and winner announced.",
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to close the event. Check that the backend is running.",
      });
    }
  };

  const handleAddMovies = async () => {
    if (addingIds.length === 0) return;
    setNotice(null);
    // Drop ids that disappeared from the approved list while the user was
    // selecting (a concurrent moderation refresh) — submitting them would
    // 500 on the FK instead of degrading gracefully.
    const validIds = addingIds.filter((id) =>
      approved.some((m) => m.id === id),
    );
    if (validIds.length === 0) {
      setAddingIds([]);
      setNotice({
        kind: "error",
        text: "Those nominees are no longer available.",
      });
      return;
    }
    try {
      await addMovies({ id: event.id, movieIds: validIds });
      setAddingIds([]);
      setNotice({
        kind: "success",
        text: `Added ${validIds.length} nominee(s).`,
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to add nominees. Check that the backend is running.",
      });
    }
  };

  return (
    <div className="rounded-card border border-white/5 bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display font-bold">{event.title}</h4>
            <Badge variant={statusVariant[event.status]}>
              {statusLabel[event.status]}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            {event.movieCount} nominees · {event.totalVotes} votes
            {event.votingEnd && (
              <>
                {" · "}
                ends {new Date(event.votingEnd).toLocaleString()}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {event.status === "UPCOMING" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleOpen(false)}
              disabled={event.movieCount === 0 || updating}
              title={
                event.movieCount === 0
                  ? "Add at least one nominee before opening voting"
                  : undefined
              }
            >
              Open Voting
            </Button>
          )}
          {event.status === "ACTIVE" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleClose}
              disabled={closing || updating}
            >
              Close & Declare Winner
            </Button>
          )}
          {(event.status === "COMPLETED" || event.status === "CLOSED") && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleOpen(true)}
              disabled={updating}
            >
              Reopen Voting
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onManage}>
            Manage
          </Button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          aria-live="polite"
          className={`mt-3 flex items-center gap-1.5 text-sm ${
            notice.kind === "error" ? "text-accent" : "text-emerald-400"
          }`}
        >
          {notice.kind === "error" ? (
            <XCircle className="size-4" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          {notice.text}
        </p>
      )}

      {event.status === "UPCOMING" && notAdded.length > 0 && (
        <div className="mt-4 border-t border-white/5 pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Add approved recommendations
            </p>
            <p className="text-xs text-muted">{addingIds.length} selected</p>
          </div>
          <MoviePicker
            movies={notAdded}
            selectedIds={addingIds}
            onToggle={toggleAdding}
          />
          <div className="mt-2 flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleAddMovies}
              disabled={addingIds.length === 0 || adding}
            >
              Add selected
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateEventModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { mutateAsync: createEvent, isPending } = useAdminCreateEvent();
  const [form, setForm] = useState({
    title: "",
    description: "",
    votingEnd: "",
    watchDate: "",
  });
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    try {
      await createEvent({
        title: form.title.trim(),
        description: form.description.trim() || null,
        votingStart: null,
        votingEnd: form.votingEnd
          ? new Date(form.votingEnd).toISOString()
          : null,
        watchDate: form.watchDate
          ? new Date(form.watchDate).toISOString()
          : null,
      });
      setForm({ title: "", description: "", votingEnd: "", watchDate: "" });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create the event. Check that the backend is running.",
      );
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New Movie Night">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label
            className="mb-1.5 block text-sm font-medium"
            htmlFor="ev-title"
          >
            Title
          </label>
          <Input
            id="ev-title"
            placeholder="e.g. Movie Night #9"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="ev-desc">
            Description <span className="text-muted">(optional)</span>
          </label>
          <Textarea
            id="ev-desc"
            rows={2}
            placeholder="What's special about this night?"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-sm font-medium"
              htmlFor="ev-end"
            >
              Voting ends <span className="text-muted">(optional)</span>
            </label>
            <Input
              id="ev-end"
              type="datetime-local"
              value={form.votingEnd}
              onChange={(e) => setForm({ ...form, votingEnd: e.target.value })}
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-sm font-medium"
              htmlFor="ev-watch"
            >
              Watch date <span className="text-muted">(optional)</span>
            </label>
            <Input
              id="ev-watch"
              type="datetime-local"
              value={form.watchDate}
              onChange={(e) => setForm({ ...form, watchDate: e.target.value })}
            />
          </div>
        </div>
        {error && <p className="text-sm text-accent">{error}</p>}
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Creating…" : "Create Event"}
        </Button>
      </form>
    </Modal>
  );
}

function ManageEventModal({
  eventId,
  onClose,
}: {
  eventId: string;
  onClose: () => void;
}) {
  const { data, isLoading } = useAdminEventDetail(eventId);
  const { mutateAsync: removeMovie } = useAdminRemoveMovie();
  const { mutateAsync: addMovies, isPending: adding } = useAdminAddMovies();
  const { data: recs } = useRecommendations();
  const [addingIds, setAddingIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const event = data?.event;
  const approved = useMemo(
    () => (recs ?? []).filter((r) => r.status === "APPROVED"),
    [recs],
  );
  const currentMovieIds = new Set(event?.eventMovies.map((em) => em.movie.id));
  const available = approved.filter((r) => !currentMovieIds.has(r.movie.id));

  const toggleAdding = (id: string) =>
    setAddingIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!event) return null;

  const handleAdd = async () => {
    if (addingIds.length === 0) return;
    setNotice(null);
    // Drop ids that left the available list while the user was selecting (the
    // recommendation list may refresh concurrently) — submitting them would
    // 500 on the FK or duplicate-insert instead of degrading gracefully.
    const validIds = addingIds.filter((id) =>
      available.some((r) => r.movie.id === id),
    );
    if (validIds.length === 0) {
      setAddingIds([]);
      setNotice("Those nominees are no longer available.");
      return;
    }
    try {
      await addMovies({ id: event.id, movieIds: validIds });
      setAddingIds([]);
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Failed to add nominees. Check that the backend is running.",
      );
    }
  };

  const handleRemove = async (eventMovieId: string) => {
    setNotice(null);
    try {
      await removeMovie({ eventId: event.id, eventMovieId });
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Failed to remove the nominee. Check that the backend is running.",
      );
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Manage — ${event.title}`}
      className="max-w-2xl"
    >
      <div className="space-y-4">
        {notice && (
          <p className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Badge variant={statusVariant[event.status]}>
            {statusLabel[event.status]}
          </Badge>
          {event.votingEnd && (
            <span>
              Voting ends {new Date(event.votingEnd).toLocaleString()}
            </span>
          )}
          {event.watchDate && (
            <span>Watch {new Date(event.watchDate).toLocaleString()}</span>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
            Nominees ({event.eventMovies.length})
          </p>
          {event.eventMovies.length === 0 ? (
            <p className="text-sm text-muted">No nominees yet.</p>
          ) : (
            <ul className="space-y-2">
              {event.eventMovies.map((em) => (
                <li
                  key={em.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-white/5 bg-background px-3 py-2"
                >
                  <span className="truncate text-sm font-medium">
                    {em.movie.title}
                    <span className="ml-2 text-muted">{em.votes} votes</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(em.id)}
                    disabled={event.status === "ACTIVE"}
                    className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-surface-light hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={`Remove ${em.movie.title}`}
                    title={
                      event.status === "ACTIVE"
                        ? "Cannot remove a nominee while voting is open"
                        : `Remove ${em.movie.title}`
                    }
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Adding nominees mid-voting would dilute existing tallies — the same
            integrity rule that blocks removal while an event is live. Only
            upcoming events accept new nominees. */}
        {event.status === "UPCOMING" && available.length > 0 && (
          <div className="border-t border-white/5 pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Add approved recommendations
              </p>
              <p className="text-xs text-muted">{addingIds.length} selected</p>
            </div>
            <MoviePicker
              movies={available.map((r) => r.movie)}
              selectedIds={addingIds}
              onToggle={toggleAdding}
            />
            <div className="mt-2 flex justify-end">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleAdd}
                disabled={addingIds.length === 0 || adding}
              >
                Add
              </Button>
            </div>
          </div>
        )}

        {/* Completed (past) nights accept photos/clips in the archive — the same
            memories the public History gallery shows. */}
        {event.status === "COMPLETED" && (
          <div className="border-t border-white/5 pt-4">
            <EventMemoriesAdmin
              eventId={event.id}
              eventTitle={event.title}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}
