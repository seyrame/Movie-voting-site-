import { useCallback, useEffect, useMemo, useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { ApiError } from "@/services/cinevote";
import { useCastVote, useEventData } from "./useCineVote";

const VOTE_KEY = "cinevote_has_voted";

function storageKey(eventId: string) {
  return `${VOTE_KEY}_${eventId}`;
}

/** True when this device already voted in the given event (per ADR-002). */
function votedFor(eventId: string): boolean {
  try {
    return localStorage.getItem(storageKey(eventId)) === "1";
  } catch {
    return false;
  }
}

/**
 * Voting state per ADR-002: one vote per device per event.
 * - localStorage flag prevents accidental double-votes on a device.
 * - The backend hard-blocks duplicate votes via a DB constraint.
 */
export function useVoting() {
  const { data } = useEventData();
  const event = data?.event ?? null;
  const eventId = event?.id ?? null;

  const [voteError, setVoteError] = useState<string | null>(null);

  // The "already voted" flag lives in localStorage (browser-only). Reading it
  // during render would mismatch between the server-rendered HTML and the
  // hydrated client, so defer until the client has mounted.
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => setHasMounted(true), []);

  // Tick once a second so the voting window (start/end) flips in place when it
  // crosses a boundary, instead of staying stale until the next refetch. The
  // event itself is cached for 30s, but Date.now() here must not be.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // The server is the source of truth for whether this device voted (it knows
  // the device cookie and the live vote rows). The localStorage flag is only a
  // fast-path backstop used before the current-event payload has arrived. Once
  // the server responds, it wins — crucially, reopening a completed event
  // clears the votes server-side, so the stale local flag must NOT lock
  // previous voters out of the reopened round.
  const serverHasVoted = data?.hasVoted ?? false;
  const hasVoted =
    hasMounted && eventId ? (data ? serverHasVoted : votedFor(eventId)) : false;

  // Reconcile the local flag with the authoritative server state so it can't
  // drift: adopt the server's "voted" verdict, and drop the flag when the
  // server says this device has no vote for the event (round reopened).
  useEffect(() => {
    if (!eventId) return;
    try {
      if (serverHasVoted) {
        localStorage.setItem(storageKey(eventId), "1");
      } else if (votedFor(eventId)) {
        localStorage.removeItem(storageKey(eventId));
      }
    } catch {
      // ignore — storage unavailable; the server verdict still applies.
    }
  }, [eventId, serverHasVoted]);

  const votingEnded = useMemo(() => {
    if (!event?.votingEnd) return false;
    return new Date(event.votingEnd).getTime() <= now;
  }, [event?.votingEnd, now]);

  // Voting is only open when the event is ACTIVE, hasn't started and hasn't
  // ended. This gates the UI so users never see a vote button that the
  // backend will reject.
  const votingOpen = useMemo(() => {
    if (!event || event.status !== "ACTIVE") return false;
    if (event.votingStart && new Date(event.votingStart).getTime() > now) {
      return false;
    }
    if (!event.votingEnd) return true;
    return new Date(event.votingEnd).getTime() > now;
  }, [event, now]);

  const { mutateAsync } = useCastVote();
  // Read the shared vote mutation state instead of this instance's own
  // isPending: multiple useVoting instances exist, and each one must disable
  // its Vote buttons while ANY vote is in flight (a second concurrent vote is
  // rejected by the server with 409).
  const isPending = useIsMutating({ mutationKey: ["vote"] }) > 0;

  const castVote = useCallback(
    async (eventMovieId: string) => {
      if (!eventId || hasVoted || !votingOpen) return;
      setVoteError(null);
      try {
        await mutateAsync(eventMovieId);
        try {
          localStorage.setItem(storageKey(eventId), "1");
        } catch {
          // storage may be unavailable (private mode); the server still guards.
        }
      } catch (err) {
        // The server rejected the vote (e.g. duplicate or voting closed) —
        // surface the reason instead of failing silently.
        const message =
          err instanceof Error
            ? err.message
            : "Voting is currently unavailable.";
        setVoteError(message);
        // If the server says this device already voted, the localStorage flag
        // is missing (cleared, another browser, or a stale cache) but the
        // backend has already recorded the vote. Converge to the voted state
        // so the button doesn't stay enabled, otherwise the next click is just
        // another 409.
        if (
          err instanceof ApiError &&
          err.status === 409 &&
          /already voted/i.test(message)
        ) {
          try {
            localStorage.setItem(storageKey(eventId), "1");
          } catch {
            // ignore — storage unavailable; server still guards.
          }
        }
      }
    },
    [eventId, hasVoted, votingOpen, mutateAsync],
  );

  return { hasVoted, votingEnded, votingOpen, isPending, voteError, castVote };
}
