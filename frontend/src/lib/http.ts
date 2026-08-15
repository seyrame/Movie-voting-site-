import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { RecommendationError } from "@/lib/services/recommendation.service";
import { TMDbError, TMDbErrorMessage } from "@/lib/services/tmdb.service";
import { VoteError } from "@/lib/services/vote.service";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

/**
 * Map any thrown error to a JSON NextResponse. Order matters: domain errors
 * first, then validation, then Prisma's known request codes.
 */
export function errorToResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", issues: err.flatten() },
      { status: 400 },
    );
  }

  if (err instanceof RecommendationError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  if (err instanceof VoteError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }

  if (err instanceof TMDbError) {
    // The technical cause (auth failure, upstream status) is an operator
    // concern — keep it in the logs and return the user-facing copy.
    console.error("TMDb upstream error:", err.message);
    return NextResponse.json({ error: TMDbErrorMessage }, { status: 502 });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return NextResponse.json(
        { error: "That record already exists." },
        { status: 409 },
      );
    }
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "A referenced record does not exist." },
        { status: 400 },
      );
    }
    if (err.code === "P2025") {
      return NextResponse.json({ error: "Record not found." }, { status: 404 });
    }
    if (err.code === "P2034") {
      // Serialization conflict / write-write deadlock inside a transaction
      // (e.g. two admins closing events at once). A retry will succeed.
      return NextResponse.json(
        { error: "The operation conflicted with another request. Retry." },
        { status: 409 },
      );
    }
  }

  console.error("Unhandled error:", err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
