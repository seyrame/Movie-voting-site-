# ADR-004: TMDb as Single Source of Movie Metadata

- **Status:** Accepted
- **Date:** 2026-08-01
- **Context:** Volume 1 requires no manual movie entry. IMDb has no free public API.
- **Decision:** Use The Movie Database (TMDb) API. The backend proxies search/details; normalized data is cached in the `Movies` table (`tmdbId` unique).
- **Consequences:**
  - Pro: posters, ratings, genres, runtime, overview are all automatic.
  - Pro: `tmdbId` prevents duplicate movie rows.
  - Con: requires a TMDb API key and a graceful-failure path when the API is down.
