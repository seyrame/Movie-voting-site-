import { useEffect, useState } from "react";
import { BarChart3, CalendarClock, ListChecks, LogOut } from "lucide-react";
import { ApiError, getAdminKey, clearAdminKey } from "@/services/cinevote";
import { useAdminEvents } from "@/hooks/useCineVote";
import { AdminLogin } from "./AdminLogin";
import { EventsTab } from "./EventsTab";
import { RecommendationsTab } from "./RecommendationsTab";
import { AnalyticsTab } from "./AnalyticsTab";
import { cn } from "@/utils/cn";

type Tab = "events" | "recommendations" | "analytics";

const tabs: Array<{ id: Tab; label: string; icon: typeof CalendarClock }> = [
  { id: "events", label: "Events", icon: CalendarClock },
  { id: "recommendations", label: "Recommendations", icon: ListChecks },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export function AdminDashboard({ onExit }: { onExit: () => void }) {
  const [authed, setAuthed] = useState(() => Boolean(getAdminKey()));
  const [tab, setTab] = useState<Tab>("events");

  // A stored key can go stale (rotated server-side). If any admin query
  // answers 401, drop the key and bounce back to the login screen instead of
  // leaving the user staring at empty tabs with no way to recover.
  const { isError: eventsQueryFailed, error: eventsQueryError } =
    useAdminEvents();

  useEffect(() => {
    if (
      eventsQueryFailed &&
      eventsQueryError instanceof ApiError &&
      eventsQueryError.status === 401
    ) {
      clearAdminKey();
      setAuthed(false);
    }
  }, [eventsQueryFailed, eventsQueryError]);

  if (!authed) {
    return <AdminLogin onAuthed={() => setAuthed(true)} />;
  }

  return (
    <div className="mx-auto max-w-screen-2xl px-4 py-10 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Admin Dashboard</h1>
          <p className="mt-1 text-muted">
            Manage Movie Nights, moderate recommendations and track
            participation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearAdminKey();
            onExit();
          }}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm text-muted transition-colors hover:text-white"
        >
          <LogOut className="size-4" /> Exit admin
        </button>
      </header>

      <nav className="mb-8 flex flex-wrap gap-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors",
              tab === id
                ? "bg-accent text-white"
                : "bg-surface-light/50 text-muted hover:text-text",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </nav>

      <div>
        {tab === "events" && <EventsTab />}
        {tab === "recommendations" && <RecommendationsTab />}
        {tab === "analytics" && <AnalyticsTab />}
      </div>
    </div>
  );
}
