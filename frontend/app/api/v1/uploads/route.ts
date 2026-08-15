import { NextResponse } from "next/server";
import { ApiError } from "@/lib/http";
import { apiHandler } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { saveUpload, MAX_VIDEO_BYTES } from "@/lib/uploads";

export const dynamic = "force-dynamic";

// Upload endpoint for custom (non-TMDb) media. Only the admin may upload —
// visitors can propose movies but cannot post images/videos. Files are
// validated (allow-listed types + size caps), stored under `public/uploads`,
// and served back by the GET handler at `app/api/v1/uploads/[name]` via the
// returned `/api/v1/uploads/<name>` URL.
export const POST = apiHandler(async (request) => {
  // Only the admin (organizer) can upload images and videos.
  requireAdmin(request);

  // Reject oversized bodies before `request.formData()` buffers them into
  // memory: the largest allowed file is the 200 MB video cap, so anything
  // larger (plus multipart framing overhead) can only be a memory DoS attempt.
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_VIDEO_BYTES + 1024 * 1024
  ) {
    throw new ApiError(413, "Uploaded file exceeds the size limit.");
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(400, "Missing 'file' field in the multipart body.");
  }
  const url = await saveUpload(file);
  return NextResponse.json({ url }, { status: 201 });
});
