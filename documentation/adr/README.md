# Architecture Decision Records

This directory records the significant architecture decisions for CineVote.
Each record is a concise, numbered document describing the context, the
decision, and the consequences.

| ADR | Title                                                                                 |
| --- | ------------------------------------------------------------------------------------- |
| 001 | [Modular Monolith over Microservices](./ADR-001-modular-monolith.md)                  |
| 002 | [One Vote Per Device Per Event (No Authentication)](./ADR-002-one-vote-per-device.md) |
| 003 | [Denormalized Vote.eventId](./ADR-003-vote-eventid.md)                                |
| 004 | [TMDb as Single Source of Movie Metadata](./ADR-004-tmdb-source.md)                   |
| 005 | [npm Workspaces Monorepo](./ADR-005-npm-workspaces.md)                                |
| 006 | [MySQL as Primary Database](./ADR-006-mysql-primary.md)                               |
| 007 | [Vitest over Jest for the Test Suite](./ADR-007-vitest-over-jest.md)                  |
