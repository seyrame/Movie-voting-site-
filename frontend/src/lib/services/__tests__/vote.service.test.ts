import { describe, expect, it } from "vitest";
import { deviceIdentifierFromRequest } from "../vote.service.js";

describe("deviceIdentifierFromRequest", () => {
  it("returns a stable 64-char sha256 hex for identical inputs", () => {
    const first = deviceIdentifierFromRequest("1.2.3.4", "Mozilla/5.0");
    const second = deviceIdentifierFromRequest("1.2.3.4", "Mozilla/5.0");
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });

  it("distinguishes different IPs", () => {
    const first = deviceIdentifierFromRequest("1.2.3.4", "Mozilla/5.0");
    const second = deviceIdentifierFromRequest("5.6.7.8", "Mozilla/5.0");
    expect(first).not.toBe(second);
  });

  it("distinguishes different user agents on the same IP", () => {
    const first = deviceIdentifierFromRequest("1.2.3.4", "Mozilla/5.0");
    const second = deviceIdentifierFromRequest("1.2.3.4", "curl/8.0");
    expect(first).not.toBe(second);
  });
});
