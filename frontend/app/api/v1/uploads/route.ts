import { NextResponse } from "next/server";
import { ApiError } from "@/lib/http";
import { apiHandler, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { createUploadSession } from "@/lib/uploads";

export const dynamic = "force-dynamic";

// Upload endpoint for custom (non-TMDb) media. Only the admin may upload —
// visitors can propose movies but cannot post images/videos. The file bytes do
// not pass through this server (Vercel serverless has no persistent disk and a
// small request body limit): the route validates the declared type/size, mints
// a short-lived Supabase Storage signed upload URL, and the client PUTs the file
// straight to Storage. The returned publicUrl is what callers persist.
export const POST = apiHandler(async (request) => {
  // Only the admin (organizer) can upload images and videos.
  requireAdmin(request);

  // Only a tiny JSON metadata body is expected; reject anything larger before
  // it is buffered into memory.
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > 1024 * 1024) {
    throw new ApiError(413, "Request body too large.");
  }

  const body = (await readJson(request)) as {
    type?: string;
    size?: number;
  };

  const session = await createUploadSession({
    type: body.type ?? "",
    size: typeof body.size === "number" ? body.size : 0,
  });
  return NextResponse.json(session, { status: 201 });
});
