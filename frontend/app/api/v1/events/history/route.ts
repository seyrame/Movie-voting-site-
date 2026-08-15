import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { getPreviousWinners } from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  const winners = await getPreviousWinners();
  return NextResponse.json({
    winners: winners.map((w) => ({
      id: w.id,
      eventId: w.event.id,
      eventTitle: w.event.title,
      movieTitle: w.movie.title,
      posterUrl: w.movie.posterUrl,
      votes: w.votes,
      watchDate: w.event.watchDate ?? w.completedDate,
      genre: w.movie.genre,
      rating: w.movie.rating,
      recommendedBy: w.recommendedBy,
      recommendedByDepartment: w.recommendedByDepartment,
    })),
  });
});
