import { describe, expect, it } from "vitest";
import { getParts } from "./useCountdown";

const NOW = new Date("2026-01-01T00:00:00Z").getTime();

describe("getParts", () => {
  it("flags a past target as expired", () => {
    expect(getParts(new Date(NOW - 1000), NOW).expired).toBe(true);
  });

  it("computes days, hours, minutes and seconds", () => {
    // 90_061_000 ms === 1 day + 1 hour + 1 minute + 1 second
    const parts = getParts(new Date(NOW + 90_061_000), NOW);
    expect(parts).toEqual({
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
      expired: false,
    });
  });

  it("zeroes every unit when the target is reached", () => {
    const parts = getParts(new Date(NOW), NOW);
    expect(parts).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      expired: true,
    });
  });
});
