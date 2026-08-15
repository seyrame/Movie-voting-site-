import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const movies = [
    {
      tmdbId: 157336,
      title: "Interstellar",
      overview:
        "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
      runtime: 169,
      rating: 8.4,
      genre: "Science Fiction, Drama, Adventure",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      backdropUrl:
        "https://image.tmdb.org/t/p/w1280/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    },
    {
      tmdbId: 693134,
      title: "Dune: Part Two",
      overview:
        "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
      runtime: 166,
      rating: 8.2,
      genre: "Science Fiction, Adventure",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
      backdropUrl:
        "https://image.tmdb.org/t/p/w1280/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
    },
    {
      tmdbId: 603,
      title: "The Matrix",
      overview:
        "A computer hacker learns from mysterious rebels about the true nature of his reality and his role in the war against its controllers.",
      runtime: 136,
      rating: 8.2,
      genre: "Action, Science Fiction",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg",
      backdropUrl:
        "https://image.tmdb.org/t/p/w1280/bX2xnavhMYjWDoZp1VM6VnU1xwe.jpg",
    },
  ];

  const event = await prisma.movieEvents.upsert({
    where: { id: "event-movie-night-1" },
    update: {
      votingEnd: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    },
    create: {
      id: "event-movie-night-1",
      title: "Movie Night #1",
      description: "Our first community movie night.",
      votingStart: new Date(),
      votingEnd: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      watchDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      status: "ACTIVE",
    },
  });

  const department = "Information Technology";

  for (const [index, movie] of movies.entries()) {
    const stored = await prisma.movies.upsert({
      where: { tmdbId: movie.tmdbId },
      update: movie,
      create: movie,
    });

    await prisma.eventMovies.upsert({
      where: { eventId_movieId: { eventId: event.id, movieId: stored.id } },
      update: {},
      create: { eventId: event.id, movieId: stored.id },
    });

    const existing = await prisma.recommendation.findFirst({
      where: { movieId: stored.id },
    });

    if (!existing) {
      await prisma.recommendation.create({
        data: {
          movieId: stored.id,
          name: `Recommender ${index + 1}`,
          department,
          reason: "A crowd favourite everyone should see.",
          status: "APPROVED",
        },
      });
    }
  }

  console.log("Seed complete:", {
    event: event.title,
    movies: movies.length,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
