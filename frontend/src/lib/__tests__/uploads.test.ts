import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/http";

const { from, createSignedUploadUrl, getPublicUrl } = vi.hoisted(() => ({
  from: vi.fn(),
  createSignedUploadUrl: vi.fn(),
  getPublicUrl: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    storage: { from },
  })),
}));

vi.mock("@/lib/env", () => ({
  env: {
    SUPABASE_URL: "https://mock.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "service-role",
  },
}));

import {
  assertUploadPath,
  createUploadSession,
  uploadKind,
  uploadKindFromUrl,
  validateUpload,
} from "@/lib/uploads";

const SUPABASE_URL =
  "https://mock.supabase.co/storage/v1/object/public/cinevote";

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
  it("derives the kind from a legacy relative upload URL", () => {
    expect(uploadKindFromUrl("/api/v1/uploads/x.jpg")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.JPEG")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.webp")).toBe("image");
    expect(uploadKindFromUrl("/api/v1/uploads/x.mp4")).toBe("video");
    expect(uploadKindFromUrl("/api/v1/uploads/x.webm")).toBe("video");
    expect(uploadKindFromUrl("/api/v1/uploads/x.mov")).toBe("video");
  });

  it("derives the kind from a Supabase public URL", () => {
    expect(uploadKindFromUrl(`${SUPABASE_URL}/x.jpg`)).toBe("image");
    expect(uploadKindFromUrl(`${SUPABASE_URL}/x.mp4`)).toBe("video");
    expect(uploadKindFromUrl(`${SUPABASE_URL}/abc-123.webp`)).toBe("image");
  });

  it("returns null for anything that is not a stored upload URL", () => {
    expect(uploadKindFromUrl("https://evil.example/x.jpg")).toBeNull();
    expect(uploadKindFromUrl("/uploads/x.jpg")).toBeNull();
    expect(uploadKindFromUrl("/api/v1/uploads/x.exe")).toBeNull();
    expect(uploadKindFromUrl("")).toBeNull();
    expect(
      uploadKindFromUrl("https://mock.supabase.co/storage/v1/object/private/cinevote/x.jpg"),
    ).toBeNull();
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

  it("accepts well-formed legacy upload URLs", () => {
    expect(assertUploadPath("/api/v1/uploads/abc-123.jpg")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/AbCd-EF.png")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/xyz.mp4")).toBe(true);
    expect(assertUploadPath("/api/v1/uploads/xyz.mov")).toBe(true);
  });

  it("accepts well-formed Supabase public URLs", () => {
    expect(assertUploadPath(`${SUPABASE_URL}/abc-123.jpg`)).toBe(true);
    expect(assertUploadPath(`${SUPABASE_URL}/AbCd-EF.webp`)).toBe(true);
    expect(assertUploadPath(`${SUPABASE_URL}/xyz.mp4`)).toBe(true);
  });

  it("rejects absolute URLs, traversal, private buckets and foreign extensions", () => {
    expect(
      assertUploadPath("https://evil.example/api/v1/uploads/x.jpg"),
    ).toBe(false);
    expect(
      assertUploadPath("https://evil.example/storage/v1/object/public/cinevote/x.jpg"),
    ).toBe(false);
    expect(
      assertUploadPath(
        "https://mock.supabase.co/storage/v1/object/private/cinevote/x.jpg",
      ),
    ).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/../etc/passwd")).toBe(false);
    expect(assertUploadPath("/uploads/x.jpg")).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/x.exe")).toBe(false);
    expect(assertUploadPath("/api/v1/uploads/x.html")).toBe(false);
    expect(assertUploadPath("/assets/x.jpg")).toBe(false);
  });
});

describe("createUploadSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mints a signed upload URL and a public URL", async () => {
    from.mockReturnValue({ createSignedUploadUrl, getPublicUrl });
    createSignedUploadUrl.mockResolvedValue({
      data: { signedUrl: "https://mock.supabase.co/signed/abc.png" },
      error: null,
    });
    getPublicUrl.mockReturnValue({
      data: { publicUrl: `${SUPABASE_URL}/abc.png` },
    });

    const session = await createUploadSession({ type: "image/png", size: 3 });

    expect(session.uploadUrl).toBe("https://mock.supabase.co/signed/abc.png");
    expect(session.publicUrl).toBe(`${SUPABASE_URL}/abc.png`);
    expect(session.path).toMatch(/^[\w-]+\.png$/);
    expect(createSignedUploadUrl).toHaveBeenCalledWith(session.path);
  });

  it("throws 500 when Supabase cannot mint a URL", async () => {
    from.mockReturnValue({ createSignedUploadUrl, getPublicUrl });
    createSignedUploadUrl.mockResolvedValue({
      data: null,
      error: { message: "bucket not found" },
    });

    try {
      await createUploadSession({ type: "image/png", size: 3 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(500);
    }
  });

  it("still enforces validation before minting", async () => {
    from.mockReturnValue({ createSignedUploadUrl, getPublicUrl });
    try {
      await createUploadSession({ type: "application/pdf", size: 3 });
      throw new Error("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(415);
      expect(createSignedUploadUrl).not.toHaveBeenCalled();
    }
  });
});