-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'CLOSED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "RecommendationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MemoryKind" AS ENUM ('IMAGE', 'VIDEO');

-- CreateTable
CREATE TABLE "MovieEvents" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "votingStart" TIMESTAMP(3),
    "votingEnd" TIMESTAMP(3),
    "watchDate" TIMESTAMP(3),
    "status" "EventStatus" NOT NULL DEFAULT 'UPCOMING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovieEvents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Movies" (
    "id" TEXT NOT NULL,
    "tmdbId" INTEGER,
    "title" TEXT NOT NULL,
    "posterUrl" TEXT,
    "backdropUrl" TEXT,
    "overview" TEXT,
    "releaseDate" TIMESTAMP(3),
    "runtime" INTEGER,
    "rating" DOUBLE PRECISION,
    "genre" TEXT,
    "videoUrl" TEXT,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Movies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recommendation" (
    "id" TEXT NOT NULL,
    "movieId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "reason" TEXT,
    "status" "RecommendationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventMovies" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "movieId" TEXT NOT NULL,

    CONSTRAINT "EventMovies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vote" (
    "id" TEXT NOT NULL,
    "eventMovieId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "deviceIdentifier" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreviousWinners" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "movieId" TEXT NOT NULL,
    "votes" INTEGER NOT NULL,
    "completedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PreviousWinners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventMemories" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "kind" "MemoryKind" NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "caption" VARCHAR(300),
    "name" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventMemories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Movies_tmdbId_key" ON "Movies"("tmdbId");

-- CreateIndex
CREATE INDEX "Recommendation_movieId_idx" ON "Recommendation"("movieId");

-- CreateIndex
CREATE INDEX "Recommendation_status_idx" ON "Recommendation"("status");

-- CreateIndex
CREATE INDEX "EventMovies_eventId_idx" ON "EventMovies"("eventId");

-- CreateIndex
CREATE INDEX "EventMovies_movieId_idx" ON "EventMovies"("movieId");

-- CreateIndex
CREATE UNIQUE INDEX "EventMovies_eventId_movieId_key" ON "EventMovies"("eventId", "movieId");

-- CreateIndex
CREATE INDEX "Vote_eventMovieId_idx" ON "Vote"("eventMovieId");

-- CreateIndex
CREATE INDEX "Vote_eventId_idx" ON "Vote"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "Vote_eventId_deviceIdentifier_key" ON "Vote"("eventId", "deviceIdentifier");

-- CreateIndex
CREATE UNIQUE INDEX "PreviousWinners_eventId_key" ON "PreviousWinners"("eventId");

-- CreateIndex
CREATE INDEX "PreviousWinners_movieId_idx" ON "PreviousWinners"("movieId");

-- CreateIndex
CREATE INDEX "EventMemories_eventId_idx" ON "EventMemories"("eventId");

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventMovies" ADD CONSTRAINT "EventMovies_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MovieEvents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventMovies" ADD CONSTRAINT "EventMovies_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_eventMovieId_fkey" FOREIGN KEY ("eventMovieId") REFERENCES "EventMovies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MovieEvents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreviousWinners" ADD CONSTRAINT "PreviousWinners_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MovieEvents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreviousWinners" ADD CONSTRAINT "PreviousWinners_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventMemories" ADD CONSTRAINT "EventMemories_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MovieEvents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;