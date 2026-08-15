import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import {
  getCurrentEvent,
  toEventWithNominees,
} from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async () => {
  const event = await getCurrentEvent();
  const payload = await toEventWithNominees(event);
  return NextResponse.json({ event: payload });
});
