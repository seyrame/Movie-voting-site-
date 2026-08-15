# ADR-003: Denormalized Vote.eventId

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Votes reference `EventMovies`, but the "one vote per event" rule needs the event in the constraint.
- **Decision:** Add `Vote.eventId` (FK to `MovieEvents`) so the rule is a single composite unique index instead of an application-level query.
- **Consequences:**
  - Pro: integrity enforced by the database; simple queries.
  - Con: `eventId` must always match the `eventMovie.eventId` — validated at the service layer.
