# ADR-002: One Vote Per Device Per Event (No Authentication)

- **Status:** Accepted
- **Date:** 2026-08-01
- **Amended:** 2026-08-03 (device identity hardening)
- **Context:** Volume 1 explicitly removes authentication to keep friction low. Volume 2 mandates voting protections.
- **Decision:**
  - Client: a `cinevote_has_voted_<eventId>` flag in localStorage prevents accidental double-votes on a device.
  - Server: a stable `Vote.deviceIdentifier` is stored, and a DB constraint
    `@@unique([eventId, deviceIdentifier])` hard-blocks a second vote per device
    per event.
  - Device identity resolution (strongest first):
    1. A server-minted, HttpOnly `cinevote_device` cookie — set on first vote,
       unguessable, and reused across events for the same browser.
    2. A hash of `IP + user-agent` — used only when `TRUST_PROXY=true` places a
       reverse proxy in front that supplies the real client IP in
       `X-Forwarded-For`.
    3. Otherwise a fresh random ID persisted as the `cinevote_device` cookie.
  - Client-supplied headers are never trusted for identity (that would let
    anyone mint unlimited device IDs).
- **Consequences:**
  - Pro: simple, no accounts, hard DB-level guarantee per device identity.
  - Con: a determined user can clear storage/cookies or change networks;
    acceptable for a community app. Without a reverse proxy, identity is
    per-browser (via the cookie) rather than per-IP.
