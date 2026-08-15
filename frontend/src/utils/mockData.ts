import type { EventMovie, MovieEvent, Recommendation } from "@/types";

export const mockEvent: MovieEvent = {
  id: "evt_demo",
  title: "Movie Night #8",
  description: "Choose tonight's movie",
  votingStart: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
  votingEnd: new Date(
    Date.now() + 2 * 86_400_000 + 14 * 3600_000,
  ).toISOString(),
  watchDate: new Date(Date.now() + 4 * 86_400_000).toISOString(),
  status: "ACTIVE",
  createdAt: new Date().toISOString(),
};

function m(
  id: string,
  title: string,
  rating: number,
  genre: string,
  year: number,
  votes: number,
  posterPath: string,
  backdropPath: string,
): EventMovie {
  return {
    id,
    eventId: mockEvent.id,
    votes,
    movie: {
      id: `movie_${id}`,
      tmdbId: 0,
      title,
      rating,
      genre,
      releaseDate: `${year}-01-01`,
      posterUrl: `https://image.tmdb.org/t/p/w500${posterPath}`,
      backdropUrl: `https://image.tmdb.org/t/p/w1280${backdropPath}`,
    },
  };
}

export const mockNominees: EventMovie[] = [
  m(
    "interstellar",
    "Interstellar",
    8.7,
    "Sci-Fi, Drama",
    2014,
    52,
    "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
  ),
  m(
    "dune",
    "Dune: Part Two",
    8.5,
    "Sci-Fi, Adventure",
    2024,
    47,
    "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    "/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
  ),
  m(
    "the-batman",
    "The Batman",
    7.8,
    "Action, Crime",
    2022,
    42,
    "/74xTEgt7R36Fpooo50r9T25onhq.jpg",
    "/nxH4HM1pvIfI7Jpls4ptHjHYXJc.jpg",
  ),
  m(
    "whiplash",
    "Whiplash",
    8.5,
    "Drama, Music",
    2014,
    29,
    "/7fn624j5lj3xTme2SgiLCeuedmO.jpg",
    "/7Db0A9xhMuc5rXZ8WuB6okGkRPA.jpg",
  ),
  m(
    "coco",
    "Coco",
    8.4,
    "Animation, Family",
    2017,
    26,
    "/gGEsBPAijhVUFoiNpgzvqAi2fKK.jpg",
    "/askg3SMvhqEl4OL57YvjOC1Zxym.jpg",
  ),
];

export const mockUpcoming: Recommendation[] = [
  {
    id: "rec1",
    name: "Seyram",
    department: "Information Technology",
    reason: "One of the greatest sci-fi movies ever made.",
    status: "APPROVED",
    createdAt: new Date().toISOString(),
    movie: {
      id: "movie_opp",
      tmdbId: 0,
      title: "Oppenheimer",
      rating: 8.3,
      genre: "Drama, History",
      releaseDate: "2023-01-01",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    },
  },
  {
    id: "rec2",
    name: "Ama Mensah",
    department: "Information Technology",
    reason: "Brilliant animation, perfect for a relaxing movie night.",
    status: "PENDING",
    createdAt: new Date().toISOString(),
    movie: {
      id: "movie_spiderverse",
      tmdbId: 0,
      title: "Spider-Man: Across the Spider-Verse",
      rating: 8.6,
      genre: "Animation, Action",
      releaseDate: "2023-01-01",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    },
  },
  {
    id: "rec3",
    name: "Michael",
    department: "Mechanical Engineering",
    reason: "Amazing character drama with incredible drumming scenes.",
    status: "PENDING",
    createdAt: new Date().toISOString(),
    movie: {
      id: "movie_whiplash2",
      tmdbId: 0,
      title: "Whiplash",
      rating: 8.5,
      genre: "Drama, Music",
      releaseDate: "2014-01-01",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/7fn624j5lj3xTme2SgiLCeuedmO.jpg",
    },
  },
];

export const mockWinners = [
  {
    eventTitle: "Movie Night #7",
    movie: {
      title: "Dune",
      rating: 8.6,
      genre: "Sci-Fi",
      releaseDate: "2021-01-01",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
    },
    votes: 56,
    watchDate: "2026-07-31T19:00:00Z",
    recommendedBy: "Seyram",
    recommendedByDepartment: "Information Technology",
  },
  {
    eventTitle: "Movie Night #6",
    movie: {
      title: "Avengers: Endgame",
      rating: 8.4,
      genre: "Action",
      releaseDate: "2019-01-01",
      posterUrl:
        "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
    },
    votes: 61,
    watchDate: "2026-07-24T19:00:00Z",
    recommendedBy: "Ama Mensah",
    recommendedByDepartment: "Information Technology",
  },
];
