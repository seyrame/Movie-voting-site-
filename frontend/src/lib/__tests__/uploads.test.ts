import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/http";
import {
  assertUploadPath,
  saveUpload,
  uploadKind,
  uploadKindFromUrl,
  validateUpload,
} from "@/lib/uploads";
import { rm } from "node:fs/promises";
import path from "node:path";
import { UPLOADS_DIR } from "@/lib/uploads";

describe("uploadKind", () => {
  it("classifies allow-listed types", () => {
    expect(uploadKind("image/png")).toBe("image");
    expect(uploadKind("video/mp4")).toBe("video");
  });

  it("returns null for anything not allow-listed", () => {
    expect(uploadKind("application/pdf")).toBeNull();
    expect(uploadKind("text/html")).toBeNull();
    expect(uploadKind("")).toBeNull();
  });
});

describe("uploadKindFromUrl", () => {
  it("derives the kind from a stored upload URL", () => {
    expect(uploadKindFromUrl("/api/v1/uploads/x.jpg")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.JPEG")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.webp")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.mp4")).toBe("video");
    expect(uploadKindFromUrl("/api/v1/uploads/x.webm")).toBe("video");
    expect(uploadKindFromUrl("/api/v1/uploads/x.mov")).toBe("video");
  });

  it("returns null for anything that is not a stored upload URL", () => {
    expect(uploadKindFromUrl("https://evil.example/x.jpg")).toBeNull();
    expect(uploadKindFromUrl("/uploads/x.jpg")).toBeNull();
    expect(uploadKindFromUrl("/api/v1/uploads/x.exe")).toBeNull();
    expect(uploadKindFromUrl("")).toBeNull();
  });
});

describe("validateUpload", () => {
  it("accepts an image within limits", () => {
    expect(validateUpload({ type: "image/webp", size: 1024 })).toEqual({
      kind: "image",
      ext: "webp",
    });
  });

  it("accepts a video within limits", () => {
    expect(validateUpload({ type: "video/webm", size: 1024 })).toEqual({
      kind: "video",
      ext: "webm",
    });
  });

  it("rejects unsupported types with 415", () => {
    expect(() =>
      validateUpload({ type: "application/x-msdownload", size: 100 }),
    ).toThrowError(ApiError);
    try {
      validateUpload({ type: "image/tiff", size: 100 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(415);
    }
  });

  it("rejects empty files with 400", () => {
    try {
      validateUpload({ type: "image/png", size: 0 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(400);
    }
  });

  it("rejects oversized images with 413", () => {
    try {
      validateUpload({ type: "image/png", size: 6 * 1024 * 1024 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(413);
    }
  });

  it("rejects oversized videos with 413", () => {
    try {
      validateUpload({ type: "video/mp4", size: 201 * 1024 * 1024 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(413);
    }
  });
});

describe("assertUploadPath", () => {
  it("accepts null/undefined", () => {
    expect(assertUploadPath(null)).toBe(true);
    expect(assertUploadPath(undefined)).toBe(true);
  });

  it("accepts well-formed upload URLs", () => {
    expect(assertUploadPath("/api/v1/uploads/abc-123.jpg")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/AbCd-EF.png")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/xyz.mp4")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/xyz.mov")).toBe(true);
  });

  it("rejects absolute URLs, traversal and foreign extensions", () => {
    expect(assertUploadPath("https://evil.example/api/v1/uploads/x.jpg")).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/../etc/passwd")).toBe(false);
    expect(assertUploadPath("/uploads/x.jpg")).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/x.exe")).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/x.html")).toBe(false);
    expect(assertUploadPath("/assets/x.jpg")).toBe(false);
  });
});

describe("saveUpload", () => {
  it("persists a file under public/uploads and returns its URL", async () => {
    const url = await saveUpload({
      type: "image/png",
      size: 3,
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    });

    expect(url).toMatch(/^\/api\/v1\/uploads\/[\w-]+\.png$/);
    const filename = path.basename(url);
    await rm(path.join(UPLOADS_DIR, filename), { force: true });
  });
});
