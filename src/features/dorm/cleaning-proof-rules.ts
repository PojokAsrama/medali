import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import {
  type CleaningStatus,
  PROOF_CLOSES_AT,
  PROOF_ON_TIME_UNTIL,
  PROOF_OPENS_AT,
} from "./cleaning-ids";
import {
  PROOF_CLOSED,
  PROOF_JUDGED,
  PROOF_NOT_OPEN,
  PROOF_NOT_TODAY,
} from "./cleaning-messages";

/*
 * When the residents of a room may send proof of its cleaning duty, and
 * whether it came on time. Read by the screen parts in the browser, so
 * nothing here may take from the database code. Times are campus times
 * to the minute, such as 06:00, which compare as text.
 */

/** A duty as the rule sees it. */
export interface ProofDuty {
  day: string;
  status: CleaningStatus;
}

/** Whether sending proof today has not opened yet, is open, or is closed. */
export type ProofWindow = "not_open" | "open" | "closed";

/** Where sending proof stands at a moment: open from 05.00 up to and with 09.00. */
export function proofWindowAt(at: Date): ProofWindow {
  const time = campusTime(at);
  if (time < PROOF_OPENS_AT) return "not_open";
  if (time > PROOF_CLOSES_AT) return "closed";
  return "open";
}

/**
 * Why a proof of a duty is refused at a moment by the server's clock, or
 * null when it may be sent: on the duty's day only, from 05.00 to 09.00,
 * while it waits to be judged.
 */
export function proofFault(duty: ProofDuty, at: Date) {
  if (duty.day !== campusDay(at)) return PROOF_NOT_TODAY;
  const window = proofWindowAt(at);
  if (window === "not_open") return PROOF_NOT_OPEN;
  if (window === "closed") return PROOF_CLOSED;
  if (duty.status !== "scheduled") return PROOF_JUDGED;
  return null;
}

/** Whether a proof came on time: by its selfie after, up to and with 06.00. */
export type ProofTimeliness = "on_time" | "late";

export function proofTimeliness(afterSentAt: Date): ProofTimeliness {
  return campusTime(afterSentAt) <= PROOF_ON_TIME_UNTIL ? "on_time" : "late";
}

export const TIMELINESS_WORDS: Record<ProofTimeliness, string> = {
  on_time: "Terkirim · tepat waktu",
  late: "Terkirim · terlambat",
};
