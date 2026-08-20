import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { ApiError } from "@/lib/http";

// Uploaded media for custom (non-TMDb) submissions is stored in a Supabase
// Storage bucket. Vercel serverless functions have no persistent filesystem,
// so files are never written to disk in production. The server validates the
// declared type/size (admin-gated), then issues a short-lived signed upload URL
// so the client streams the file bytes straight to Supabase Storage and only
// the permanent public URL is persisted in the database.

export const UPLOADS_BUCKET = "cinevote";

export type UploadKind = "image" | "video";

interface UploadRule {
  kind: UploadKind;
  ext: string;
  maxBytes: number;
}

// Only a small allow-list of content types is accepted. MIME types are treated
// as untrusted input (clients can lie), but the extension used in storage is
// derived from this table — never from the filename — so a mislabeled file is
// stored as the extension its claimed type maps to (e.g. a .exe sent as
// "image/png" becomes <uuid>.png and is served with image/png).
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

// A stored upload URL is one of two server-validated forms:
//   - legacy relative:  /api/v1/uploads/<uuid>.<ext>   (old disk-based deploys)
//   - Supabase public:  https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<uuid>.<ext>
// Everything else (absolute URLs on other hosts, ../ tricks, foreign
// extensions) is refused when persisting it.
const EXT_PATTERN = "(jpe?g|png|webp|gif|mp4|webm|mov)";
const RELATIVE_PATTERN = new RegExp(
  `^\\/api\\/v1\\/uploads\\/[\\w-]+\\.${EXT_PATTERN}$`,
  "i",
);
const SUPABASE_PATTERN = new RegExp(
  `^https:\\/\\/[\\w-]+\\.supabase\\.co\\/storage\\/v1\\/object\\/public\\/[\\w-]+\\/[\\w-]+\\.${EXT_PATTERN}$`,
  "i",
);

/** Derive the media kind from a stored upload URL. Used by callers that attach
 *  an existing upload to another record (e.g. memories) so the kind is always
 *  inferred from the allow-listed extension, never trusted from the client. */
export function uploadKindFromUrl(url: string): UploadKind | null {
  const m =
    /(?:^\/api\/v1\/uploads\/|^https:\/\/[\w-]+\.supabase\.co\/storage\/v1\/object\/public\/[\w-]+\/)[\w-]+\.(jpe?g|png|webp|gif|mp4|webm|mov)$/i.exec(
      url,
    );
  if (!m) return null;
  return EXT_TO_KIND[m[1].toLowerCase()] ?? null;
}

/** A stored upload URL must be a known server upload form with an allow-listed
 *  media extension — refuse anything else (foreign hosts, ../ tricks, HTML) when
 *  persisting it. */
export function assertUploadPath(url: string | null | undefined): boolean {
  if (!url) return true;
  return RELATIVE_PATTERN.test(url) || SUPABASE_PATTERN.test(url);
}

/** Validate an incoming file's declared type + size. Throws ApiError on
 *  rejection; returns the safe storage extension on success. */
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

/** Server-side Supabase client (service role). Never expose the service key to
 *  the browser — it is only used inside route handlers. */
function supabaseAdmin() {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

export interface UploadSession {
  /** Short-lived signed PUT URL the client uploads the file bytes to. */
  uploadUrl: string;
  /** Permanent public URL to persist in the database. */
  publicUrl: string;
  /** Object path inside the bucket (server-minted, random UUID). */
  path: string;
}

/**
 * Validate a file's declared metadata and mint a signed upload URL for it. The
 * file bytes never pass through the server (Vercel has a small body limit and
 * no persistent disk) — the client PUTs them directly to Supabase Storage. The
 * object path is server-minted so no client-supplied path can reach the bucket.
 */
export async function createUploadSession(file: {
  type: string;
  size: number;
}): Promise<UploadSession> {
  const { ext } = validateUpload(file);
  const path = `${randomUUID()}.${ext}`;
  const { data, error } = await supabaseAdmin()
    .storage.from(UPLOADS_BUCKET)
    .createSignedUploadUrl(path);
  if (error) {
    console.error("Supabase upload URL error:", error.message);
    throw new ApiError(500, "Could not create an upload URL.");
  }
  const { data: publicData } = supabaseAdmin()
    .storage.from(UPLOADS_BUCKET)
    .getPublicUrl(path);
  return { uploadUrl: data.signedUrl, publicUrl: publicData.publicUrl, path };
}
