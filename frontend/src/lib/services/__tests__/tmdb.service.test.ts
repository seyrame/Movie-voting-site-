import { describe, expect, it } from "vitest";
import { backdropUrl, posterUrl, trailerEmbedUrl } from "../tmdb.service.js";

describe("TMDb image URL helpers", () => {
  it("posterUrl returns null when no path is given", () => {
    expect(posterUrl(null)).toBeNull();
  });

  it("posterUrl builds a w500 image URL", () => {
    expect(posterUrl("/abc.jpg")).toBe(
      "https://image.tmdb.org/t/p/w500/abc.jpg",
    );
  });

  it("backdropUrl returns null when no path is given", () => {
    expect(backdropUrl(null)).toBeNull();
  });

  it("backdropUrl builds a w1280 image URL", () => {
    expect(backdropUrl("/xyz.jpg")).toBe(
      "https://image.tmdb.org/t/p/w1280/xyz.jpg",
    );
  });
});

describe("trailerEmbedUrl", () => {
  it("builds an autoplay YouTube embed URL from the video key", () => {
    expect(
      trailerEmbedUrl({
        key: "zSWdZVtXT7E",
        name: "Official Trailer",
        site: "YouTube",
        type: "Trailer",
      }),
    ).toBe("https://www.youtube.com/embed/zSWdZVtXT7E?autoplay=1&rel=0");
  });
});
