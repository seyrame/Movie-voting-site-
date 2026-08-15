import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@/lib/http";

// Uploaded media for custom (non-TMDb) submissions is stored on the server
// disk under `public/uploads` and served back by the GET route handler at
// `app/api/v1/uploads/[name]` (Next.js production does not serve files added
// to `public/` after startup, so a route handler is required). See
// DEPLOYMENT.md — the folder must be mounted as a volume in Docker so uploads
// survive container restarts/redeploys.

export const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

export type UploadKind = "image" | "video";

interface UploadRule {
  kind: UploadKind;
  ext: string;
  maxBytes: number;
}

// Only a small allow-list of content types is accepted. MIME types are treated
// as untrusted input (clients can lie), but the extension stored on disk is
// derived from this table — never from the filename — so a mislabeled file is
// written as the extension its claimed type maps to (e.g. a .exe sent as
// "image/png" becomes /uploads/<uuid>.png and is served with image/png).
const RULES: Record<string, UploadRule> = {
  "image/jpeg": { kind: "image", ext: "jpg", maxBytes: 5 * 1024 * 1024 },
  "image/png": { kind: "image", ext: "png", maxBytes: 5 * 1024 * 1024 },
  "image/webp": { kind: "image", ext: "webp", maxBytes: 5 * 1024 * 1024 },
  "image/gif": { kind: "image", ext: "gif", maxBytes: 10 * 1024 * 1024 },
  "video/mp4": { kind: "video", ext: "mp4", maxBytes: 200 * 1024 * 1024 },
  "video/webm": { kind: "video", ext: "webm", maxBytes: 200 * 1024 * 1024 },
  "video/quicktime": { kind: "video", ext: "mov", maxBytes: 200 * 1024 * 1024 },
};

export const MAX_IMAGE_BYTES = RULES["image/png"].maxBytes;
export const MAX_VIDEO_BYTES = RULES["video/mp4"].maxBytes;

export function uploadKind(mime: string): UploadKind | null {
  return RULES[mime]?.kind ?? null;
}

const EXT_TO_KIND: Record<string, UploadKind> = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  gif: "image",
  mp4: "video",
  webm: "video",
  mov: "video",
};

/** Derive the media kind from a stored `/api/v1/uploads/<name>` URL. Used by
 *  callers that attach an existing upload to another record (e.g. memories) so
 *  the kind is always inferred from the allow-listed extension, never trusted
 *  from the client. */
export function uploadKindFromUrl(url: string): UploadKind | null {
  const m = /^\/api\/v1\/uploads\/[\w-]+\.(jpe?g|png|webp|gif|mp4|webm|mov)$/i.exec(
    url,
  );
  if (!m) return null;
  return EXT_TO_KIND[m[1].toLowerCase()] ?? null;
}

/** Validate an incoming file's claimed type + size. Throws ApiError on
 *  rejection; returns the safe on-disk extension on success. */
export function validateUpload(file: {
  type: string;
  size: number;
}): { kind: UploadKind; ext: string } {
  const rule = RULES[file.type];
  if (!rule) {
    throw new ApiError(
      415,
      `Unsupported file type "${file.type}". Upload a JPEG/PNG/WebP/GIF image or MP4/WebM/MOV video.`,
    );
  }
  if (file.size <= 0) {
    throw new ApiError(400, "Uploaded file is empty.");
  }
  if (file.size > rule.maxBytes) {
    const limitMb = rule.maxBytes / (1024 * 1024);
    throw new ApiError(
      413,
      `${rule.kind === "image" ? "Image" : "Video"} exceeds the ${limitMb} MB limit.`,
    );
  }
  return { kind: rule.kind, ext: rule.ext };
}

/** Persist an uploaded file to `public/uploads` and return its public URL.
 *  The filename is server-minted (random UUID + extension derived from the
 *  allow-listed type) so no client-supplied path can traverse the folder. */
export async function saveUpload(file: {
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
}): Promise<string> {
  const { ext } = validateUpload(file);
  await mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  const data = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOADS_DIR, filename), data);
  return `/api/v1/uploads/${filename}`;
}

/** A stored upload URL must be a relative `/api/v1/uploads/<name>` path with a
 *  known media extension — refuse anything else (absolute URLs, ../ tricks)
 *  when persisting it. */
export function assertUploadPath(url: string | null | undefined): boolean {
  if (!url) return true;
  return /^\/api\/v1\/uploads\/[\w-]+\.(jpe?g|png|webp|gif|mp4|webm|mov)$/i.test(
    url,
  );
}
