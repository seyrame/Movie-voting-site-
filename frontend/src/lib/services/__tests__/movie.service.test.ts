import { describe, expect, it } from "vitest";
import { toMovieData } from "../movie.service.js";

describe("toMovieData", () => {
  it("maps a TMDb movie to normalized movie data", () => {
    const data = toMovieData({
      id: 123,
      title: "Interstellar",
      overview: "A journey through a wormhole.",
      poster_path: "/poster.jpg",
      backdrop_path: "/backdrop.jpg",
      release_date: "2014-11-07",
      vote_average: 8.4,
      genres: [
        { id: 1, name: "Sci-Fi" },
        { id: 2, name: "Drama" },
      ],
      runtime: 169,
    });

    expect(data).toEqual({
      tmdbId: 123,
      title: "Interstellar",
      overview: "A journey through a wormhole.",
      posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
      backdropUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
      releaseDate: new Date("2014-11-07"),
      runtime: 169,
      rating: 8.4,
      genre: "Sci-Fi, Drama",
    });
  });

  it("handles missing optional fields", () => {
    const data = toMovieData({
      id: 1,
      title: "Unknown",
      overview: null,
      poster_path: null,
      backdrop_path: null,
      release_date: null,
      vote_average: 0,
      genres: [],
      runtime: null,
    });

    expect(data.posterUrl).toBeNull();
    expect(data.backdropUrl).toBeNull();
    expect(data.genre).toBeNull();
    expect(data.releaseDate).toBeNull();
  });
});
