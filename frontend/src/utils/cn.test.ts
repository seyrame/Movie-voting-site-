import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("joins truthy class names and drops falsy ones", () => {
    expect(cn("a", "b", undefined, null, false, "c")).toBe("a b c");
  });

  it("passes through a single class string", () => {
    expect(cn("px-4 py-2")).toBe("px-4 py-2");
  });

  it("returns an empty string when nothing is passed", () => {
    expect(cn()).toBe("");
  });
});
