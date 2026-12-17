import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { CleaningStatus } from "./cleaning-ids";
import {
  PROOF_JUDGED,
  PROOF_NOT_TODAY,
  proofClosed,
  proofNotOpen,
} from "./cleaning-messages";
import type { ProofHours } from "./cleaning-proof-hours";

/*
 * When the residents of a room may send proof of its cleaning duty, and
 * whether it came on time, by the hours of the duty's dorm on its day.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code. Times are campus times to the minute, such as
 * 06:00, which compare as text.
 */

/** A duty as the rule sees it. */
export interface ProofDuty {
  day: string;
  status: CleaningStatus;
}

/** Whether sending proof today has not opened yet, is open, or is closed. */
export type ProofWindow = "not_open" | "open" | "closed";

/** Where sending proof stands at a moment: open from buka up to and with tutup. */
export function proofWindowAt(at: Date, hours: ProofHours): ProofWindow {
  const time = campusTime(at);
  if (time < hours.opensAt) return "not_open";
  if (time > hours.closesAt) return "closed";
  return "open";
}

/**
 * Why a proof of a duty is refused at a moment by the server's clock, or
 * null when it may be sent: on the duty's day only, within the hours of
 * its dorm on that day, while it waits to be judged.
 */
export function proofFault(duty: ProofDuty, at: Date, hours: ProofHours) {
  if (duty.day !== campusDay(at)) return PROOF_NOT_TODAY;
  const window = proofWindowAt(at, hours);
  if (window === "not_open") return proofNotOpen(hours);
  if (window === "closed") return proofClosed(hours);
  if (duty.status !== "scheduled") return PROOF_JUDGED;
  return null;
}

/** Whether a proof came on time: by its photo after, up to and with batas tepat waktu. */
export type ProofTimeliness = "on_time" | "late";

export function proofTimeliness(
  afterSentAt: Date,
  hours: ProofHours,
): ProofTimeliness {
  return campusTime(afterSentAt) <= hours.onTimeUntil ? "on_time" : "late";
}

export const TIMELINESS_WORDS: Record<ProofTimeliness, string> = {
  on_time: "Terkirim · tepat waktu",
  late: "Terkirim · terlambat",
};
