import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { listEventMemories } from "@/lib/services/memory.service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  const memories = await listEventMemories();
  return NextResponse.json({ memories });
});
