import { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import {
  adminApi,
  ApiError,
  clearAdminKey,
  setAdminKey,
} from "@/services/cinevote";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function AdminLogin({ onAuthed }: { onAuthed: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      setAdminKey(key.trim());
      await adminApi.verifyKey();
      onAuthed();
    } catch (err) {
      // Don't leave an invalid key cached — otherwise the dashboard would
      // render as "authed" with a key the server rejects.
      clearAdminKey();
      if (err instanceof ApiError && err.status === 401) {
        setError(
          "Invalid admin key. Check ADMIN_API_KEY in your server environment.",
        );
      } else {
        setError(
          "Could not reach the server. Check that the backend is running.",
        );
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="mx-auto grid min-h-[70svh] max-w-md place-items-center px-4 py-16">
      <div className="w-full rounded-card border border-white/5 bg-surface p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-accent/15">
          <ShieldCheck className="size-7 text-accent" />
        </div>
        <h2 className="mt-4 text-center font-display text-2xl font-bold">
          Organizer Access
        </h2>
        <p className="mt-1 text-center text-sm text-muted">
          Enter the admin key to manage events, recommendations and analytics.
        </p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              type="password"
              autoComplete="current-password"
              placeholder="Admin key"
              className="pl-9"
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-accent">{error}</p>}
          <Button
            type="submit"
            className="w-full"
            disabled={checking || !key.trim()}
          >
            {checking ? "Verifying…" : "Unlock Dashboard"}
          </Button>
        </form>
      </div>
    </section>
  );
}
