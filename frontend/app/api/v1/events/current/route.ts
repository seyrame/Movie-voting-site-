import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/api";
import {
  DEVICE_COOKIE,
  hasVotedForEvent,
} from "@/lib/services/vote.service";
import {
  getCurrentEvent,
  toEventWithNominees,
} from "@/lib/services/event.service";

export const dynamic = "force-dynamic";

export const GET = apiHandler(async (request) => {
  const event = await getCurrentEvent();
  const payload = await toEventWithNominees(event);

  // Device-specific: whether this browser already voted in the current event.
  // The server is authoritative — it clears votes when an event is reopened, so
  // a voter from the previous round is correctly allowed to vote again (the
  // client's cached flag must not lock them out of the reopened round).
  const deviceIdentifier = request.cookies.get(DEVICE_COOKIE)?.value;
  const hasVoted =
    !!event && !!deviceIdentifier
      ? await hasVotedForEvent(event.id, deviceIdentifier)
      : false;

  return NextResponse.json({ event: payload, hasVoted });
});
