import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { UPLOADS_DIR } from "@/lib/uploads";

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

// Matches the extension allow-list in `lib/uploads.ts`. Only server-minted
// UUID filenames are served, so this guards against path traversal.
const NAME_PATTERN = /^[\w-]+\.(jpe?g|png|webp|gif|mp4|webm|mov)$/i;

async function resolveUpload(name: string): Promise<string | null> {
  if (!NAME_PATTERN.test(name)) return null;
  const resolved = path.join(UPLOADS_DIR, name);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  try {
    const info = await stat(resolved);
    if (!info.isFile()) return null;
    return resolved;
  } catch {
    return null;
  }
}

interface RangeResult {
  start: number;
  end: number;
  status: number;
  contentRange?: string;
}

function parseRange(
  header: string | null,
  size: number,
): RangeResult | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m) return { start: 0, end: size - 1, status: 200 };
  const [, rawStart, rawEnd] = m;
  let start: number;
  let end: number;
  if (rawStart === "") {
    // Suffix range, e.g. `bytes=-500` → last 500 bytes.
    const suffix = Number(rawEnd);
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd === "" ? size - 1 : Number(rawEnd);
  }
  if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start > end) {
    return null;
  }
  if (start >= size) return null;
  if (end >= size) end = size - 1;
  return { start, end, status: 206, contentRange: `bytes ${start}-${end}/${size}` };
}

function buildHeaders(
  filePath: string,
  range: RangeResult,
): Headers {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const headers = new Headers({
    "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
    "Content-Length": String(range.end - range.start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });
  if (range.contentRange) {
    headers.set("Content-Range", range.contentRange);
  }
  return headers;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params;
  const filePath = await resolveUpload(name);
  if (!filePath) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const info = await stat(filePath);
  const range = parseRange(request.headers.get("range"), info.size);
  if (!range) {
    return new NextResponse(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${info.size}` },
    });
  }

  const headers = buildHeaders(filePath, range);
  const stream = Readable.toWeb(
    createReadStream(filePath, { start: range.start, end: range.end }),
  );
  return new NextResponse(stream as unknown as BodyInit, {
    status: range.status,
    headers,
  });
}
