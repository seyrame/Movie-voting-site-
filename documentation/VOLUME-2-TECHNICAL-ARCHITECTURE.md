# Volume 2 — Technical Architecture & Engineering Blueprint

# Project: **CineVote — Community Movie Night Platform**

> **Implementation note (2026-08-03):** This blueprint originally specified a
> separate Express `backend/` workspace serving the SPA. During Phase 6 the
> backend was consolidated into the Next.js application as route handlers under
> `frontend/app/api/v1` (Prisma still in `frontend/prisma`), so the product
> ships as a single unit. See the ADRs and the current README for the
> implemented structure; the sections below describe the intended architecture
> that this implementation realises.

## Document Purpose

This document defines the technical foundation of CineVote.

It establishes:

- Technology choices
- System architecture
- Application structure
- Database design
- API strategy
- Development standards
- Security principles
- Deployment strategy

Every development phase must follow this blueprint unless a deliberate architectural improvement is proposed and justified.

---

# 1. Engineering Philosophy

CineVote should be developed as a professional full-stack application.

The priority order is:

1. User experience
2. Maintainability
3. Scalability
4. Performance
5. Security
6. Developer experience

The application should not be built as a quick prototype.

Every decision should consider:

> "Would this architecture still work if this application grew from 100 users to 100,000 users?"

---

# 2. Recommended Technology Stack

## Frontend

### Framework

**React + TypeScript**

Reason:

- Component-based architecture
- Large ecosystem
- Excellent for interactive interfaces
- Strong developer experience

---

### Build Tool

**Vite**

Reason:

- Extremely fast development server
- Modern tooling
- Optimized production builds

---

### Styling

**Tailwind CSS**

Purpose:

- Rapid UI development
- Consistent design system
- Responsive layouts

---

### Animation

**Framer Motion**

Used for:

- Movie card animations
- Page transitions
- Modal animations
- Leaderboard changes
- Winner celebration effects

---

### State Management

Recommended:

**Zustand**

Purpose:

Manage:

- Voting state
- Current event
- User interactions
- UI state

---

### Server Data Management

**TanStack Query**

Purpose:

Manage:

- API requests
- Caching
- Loading states
- Error handling

---

### Forms

**React Hook Form + Zod**

Purpose:

- Recommendation forms
- Validation
- Error messages

---

### Icons

**Lucide React**

Purpose:

Modern lightweight icons.

---

### Carousel

**Swiper.js**

Purpose:

Netflix-style horizontal movie browsing.

---

# 3. Backend Architecture

## Runtime

Node.js

---

## Framework

Express.js

Purpose:

- REST API
- Business logic
- Middleware
- Server communication

---

## ORM

Prisma ORM

Purpose:

- Database management
- Type-safe queries
- Migration handling

---

## Database

Recommended:

PostgreSQL (via Supabase)

Reason:

- Reliable relational database
- Good for structured data
- Managed Postgres + Storage from the same provider, works with Vercel serverless

Alternative:

MySQL

---

# 4. Overall Architecture

Architecture style:

## Modular Monolith

Not microservices.

Reason:

The application is not large enough to justify microservices.

A modular monolith provides:

- Easier development
- Easier deployment
- Cleaner separation
- Future scalability

---

Structure:

```
CineVote

├── frontend
├── backend
├── database
└── documentation
```

---

# 5. Frontend Architecture

Recommended structure:

```
frontend

src

├── assets

├── components

│   ├── Navbar

│   ├── MovieCard

│   ├── Countdown

│   ├── Leaderboard

│   ├── Modal

│   └── Button


├── sections

│   ├── Hero

│   ├── FeaturedMovie

│   ├── CurrentMovies

│   ├── Recommendations

│   └── History


├── pages


├── hooks


├── services


├── store


├── types


├── utils


└── App.tsx
```

---

# 6. Component Philosophy

Components must be:

- Reusable
- Independent
- Easy to test
- Easy to modify

Avoid:

- Giant components
- Repeated code
- Hardcoded values

---

Example:

Bad:

```
MoviePage.jsx
(2000 lines)
```

Good:

```
MovieCard

VoteButton

RatingBadge

RecommendationInfo
```

---

# 7. Backend Architecture

Structure:

```
backend

src

├── controllers

├── routes

├── services

├── middleware

├── prisma

├── models

├── utils

├── config

└── server.ts
```

---

## Responsibilities

### Controllers

Handle requests.

Example:

```
POST /recommendations
```

---

### Services

Contain business logic.

Example:

- Calculate winner
- Validate votes
- Fetch movie information

---

### Middleware

Handle:

- Errors
- Validation
- Security
- Logging

---

# 8. Database Architecture

Database must be normalized.

---

# Table 1: MovieEvents

Purpose:

Store movie night sessions.

Fields:

```
id

title

description

voting_start

voting_end

watch_date

status

created_at
```

Status:

```
UPCOMING

ACTIVE

CLOSED

COMPLETED
```

---

# Table 2: Movies

Stores movie information.

Fields:

```
id

tmdb_id

title

poster_url

backdrop_url

overview

release_date

runtime

rating

genre
```

---

# Table 3: Recommendations

Stores user submissions.

Fields:

```
id

movie_id

name

department

reason

status

created_at
```

Status:

```
PENDING

APPROVED

REJECTED
```

---

# Table 4: EventMovies

Connects movies to voting events.

Fields:

```
id

event_id

movie_id
```

Purpose:

Allows movies to participate in specific events.

---

# Table 5: Votes

Stores votes.

Fields:

```
id

event_movie_id

device_identifier

created_at
```

---

# Table 6: PreviousWinners

Stores history.

Fields:

```
id

event_id

movie_id

votes

completed_date
```

---

# Table 7: EventMemories

Community photos/videos shared from a past (completed) Movie Night.

Fields:

```
id

event_id

kind        # IMAGE | VIDEO

url         # public Supabase Storage URL (server-minted upload)

caption

name

created_at
```

---

# 9. API Architecture

REST API.

Base:

```
/api/v1
```

---

## Movie APIs

Search movies:

```
GET /movies/search
```

Fetch details:

```
GET /movies/:id
```

---

## Recommendation APIs

Create recommendation:

```
POST /recommendations
```

Get recommendations:

```
GET /recommendations
```

Approve recommendation:

```
PATCH /recommendations/:id
```

---

## Voting APIs

Vote:

```
POST /votes
```

Get leaderboard:

```
GET /votes/leaderboard
```

---

## Event APIs

Current event:

```
GET /events/current
```

Create event:

```
POST /events
```

Close event:

```
PATCH /events/:id/close
```

Memories (photos/videos from past nights):

```
GET    /events/memories                 # all memories for archived events
POST   /events/:id/memories             # add a memory to a completed event
DELETE /events/:id/memories/:memoryId   # remove a memory (admin)
```

---

# 10. External API Integration

## TMDb Integration

Purpose:

Movie discovery.

Flow:

User searches:

```
Interstellar
```

Frontend sends request.

Backend communicates with TMDb.

Returns:

- Poster
- Rating
- Genre
- Runtime
- Overview

Frontend displays results.

---

# 11. Voting Logic

Rules:

A user can vote once per event.

Since authentication is not used:

Implement:

## Client Protection

Local storage:

```
voted_event_123=true
```

---

## Server Protection

Store:

- Device identifier
- Timestamp
- Event ID

---

# 12. Security Standards

Implement:

## Backend Security

- Helmet.js
- CORS configuration
- Input validation
- Rate limiting
- Environment variables

---

## Data Protection

Never expose:

- API keys
- Database credentials
- Secrets

---

# 13. Error Handling

Every feature must handle:

Examples:

TMDb unavailable:

```
Unable to fetch movie information.
Try again later.
```

Voting expired:

```
Voting has ended.
```

Duplicate recommendation:

```
This movie has already been submitted.
```

---

# 14. Performance Strategy

Frontend:

- Lazy loading images
- Code splitting
- Component optimization
- Image optimization

Backend:

- Database indexing
- Efficient queries
- API caching

---

# 15. Testing Strategy

Testing should include:

## Frontend

- Component testing
- User interaction testing

## Backend

- API testing
- Database testing

Tools:

- Jest
- React Testing Library
- Postman

---

# 16. Development Tools

Recommended:

## Version Control

Git + GitHub

---

## Code Quality

ESLint

Prettier

---

## Environment

Node.js

npm/pnpm

---

## API Testing

Postman

---

## Database Tools

Supabase SQL Editor

Prisma Studio

---

# 17. Deployment Strategy

Frontend:

Possible:

- Vercel
- Netlify

Backend:

Possible:

- Render
- Railway
- AWS

Database:

Possible:

- Supabase (Postgres)
- PlanetScale
- AWS RDS

---

# 18. Development Workflow

Every feature follows:

```
Requirement

→

Planning

→

Architecture Decision

→

Implementation

→

Testing

→

Review

→

Optimization
```

---

# 19. AI Development Rules

The AI must:

Before implementing:

1. Understand the requirement.
2. Identify possible issues.
3. Suggest improvements.
4. Explain the approach.

During implementation:

- Follow existing architecture.
- Avoid unnecessary changes.
- Maintain consistency.

After implementation:

Explain:

- What was built.
- Why it was built this way.
- How to test it.
- Possible improvements.

---

# 20. Phase Compatibility

This architecture supports:

Phase 0:
Project setup and planning.

Phase 1:
Frontend design system.

Phase 2:
Movie search and recommendations.

Phase 3:
Voting system.

Phase 4:
Admin management.

Phase 5:
History and winner system.

Phase 6:
Optimization and deployment.

---

# Final Instruction

You are responsible for building CineVote as a professional software product.

Do not prioritize speed over quality.

Do not generate random code without understanding the system.

Every implementation must fit the architecture.

Every feature must improve the overall product.

Think like a senior engineering team building a real-world entertainment platform.

---

**End of Volume 2 — Technical Architecture & Engineering Blueprint**

Next: Volume 3 — Phase Development Roadmap & Execution Strategy
