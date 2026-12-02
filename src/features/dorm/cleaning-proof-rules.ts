import { campusDay } from "@/academic-periods/campus-day";
import type { CleaningStatus } from "./cleaning-ids";
import { PROOF_JUDGED, PROOF_NOT_TODAY } from "./cleaning-messages";

/*
 * When the residents of a room may send proof of its cleaning duty. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** A duty as the rule sees it. */
export interface ProofDuty {
  day: string;
  status: CleaningStatus;
}

/**
 * Why a proof of a duty is refused at a moment by the server's clock, or
 * null when it may be sent: on the duty's day only, while it waits to be
 * judged.
 */
export function proofFault(duty: ProofDuty, at: Date) {
  if (duty.day !== campusDay(at)) return PROOF_NOT_TODAY;
  if (duty.status !== "scheduled") return PROOF_JUDGED;
  return null;
}
