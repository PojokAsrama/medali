import { shownMoment } from "@/ui/day";
import {
  DEPARTURE_CLOSED,
  DEPARTURE_NOT_APPROVED,
  departureNotOpen,
  NEEDS_NO_DEPARTURE,
} from "./departure-messages";
import { DEPARTURE_OPENS_MINUTES } from "./leave-ids";
import { ALREADY_BACK } from "./return-messages";
import { needsReturn, type ReturningLeave } from "./return-rules";

/*
 * When a resident reports out of the dorm on leave. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

const MINUTE_MS = 60 * 1000;

/** When "Lapor keluar asrama" opens: some minutes before the start. */
export function departureOpensAt(
  leave: Pick<ReturningLeave, "startsAt">,
): Date {
  return new Date(
    leave.startsAt.getTime() - DEPARTURE_OPENS_MINUTES * MINUTE_MS,
  );
}

/**
 * Why a report of leaving the dorm on a leave is refused at a moment, or
 * null when it may be sent: Izin pesiar and Izin khusus that are
 * approved only, from some minutes before the start up to the return
 * time.
 */
export function departureFault(leave: ReturningLeave, at: Date) {
  if (!needsReturn(leave.kind)) return NEEDS_NO_DEPARTURE;
  if (leave.status === "completed") return ALREADY_BACK;
  if (leave.status !== "approved") return DEPARTURE_NOT_APPROVED;
  const opens = departureOpensAt(leave);
  if (at < opens) return departureNotOpen(shownMoment(opens));
  if (at > leave.endsAt) return DEPARTURE_CLOSED;
  return null;
}
