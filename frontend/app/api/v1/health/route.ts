import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  let database = "disconnected";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "connected";
  } catch {
    database = "disconnected";
  }

  return NextResponse.json({
    status: database === "connected" ? "ok" : "degraded",
    service: "cinevote-api",
    version: "0.1.0",
    database,
    timestamp: new Date().toISOString(),
  });
});
