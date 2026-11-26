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

/** What "Riwayat izin saya" offers and says about leaving the dorm on a leave. */
export type OwnDeparture =
  | { kind: "none" }
  /** Lapor keluar dibuka (time). */
  | { kind: "opens"; at: string }
  /** "Lapor keluar asrama". */
  | { kind: "open" }
  /** Sudah lapor keluar (time), by the server's clock. */
  | { kind: "sent"; sentAt: string }
  /** The return time passed with no report of leaving. */
  | { kind: "closed" };

/**
 * What the resident's history shows about leaving the dorm on a leave at
 * a moment, from its report of leaving. Nothing for ITMK, and nothing
 * for leave that is not approved unless it was reported out before.
 */
export function ownDepartureOf(
  leave: ReturningLeave,
  departure: { sentAt: Date } | null,
  now: Date,
): OwnDeparture {
  if (!needsReturn(leave.kind)) return { kind: "none" };
  if (departure !== null) {
    return { kind: "sent", sentAt: shownMoment(departure.sentAt) };
  }
  if (leave.status !== "approved") return { kind: "none" };
  const opens = departureOpensAt(leave);
  if (now < opens) return { kind: "opens", at: shownMoment(opens) };
  if (now > leave.endsAt) return { kind: "closed" };
  return { kind: "open" };
}
