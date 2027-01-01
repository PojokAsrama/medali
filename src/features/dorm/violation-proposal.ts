import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import type { DormId } from "@/dorms/dorms";
import type { MarkReason } from "./count-ids";
import { momentOf } from "./leave-time";

/*
 * Which mark of "Presensi lantai" is proposed as a violation, and when.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** How long after the start of its activity a mark is proposed. */
export const PROPOSAL_WAIT_MINUTES = 60;

/** How many days after its activity a proposal is still offered. */
export const PROPOSAL_DAYS = 7;

/** The hour the scheduled proposals are announced, on campus. */
export const PROPOSAL_ANNOUNCEMENT_TIME = "19:45";

const MINUTE_MS = 60 * 1000;

/** The marks that may be proposed as a violation: Telat and Tidak hadir. */
export type ProposedMark = "late" | "absent";

/** What a count holds of a resident: Tidak hadir or not, and the reason. */
export interface HeldMark {
  isAbsent: boolean;
  reason: MarkReason | null;
}

/**
 * Telat or Tidak hadir, or null for a mark that is neither: Hadir, and
 * Haid and Mandi wajib, which are Izin.
 */
export function proposedMark(mark: HeldMark): ProposedMark | null {
  if (mark.reason === "late") return "late";
  if (mark.reason !== null) return null;
  return mark.isAbsent ? "absent" : null;
}

/**
 * What an activity proposes for Telat and for Tidak hadir; null for a
 * mark it proposes nothing for.
 */
export type ByMark<T> = Record<ProposedMark, T | null>;

/** What an activity proposes for a mark, or null for nothing. */
export function proposedFor<T>(mark: HeldMark, types: ByMark<T>): T | null {
  const proposed = proposedMark(mark);
  return proposed === null ? null : types[proposed];
}

/**
 * Whether 60 minutes have passed since an activity started on its day.
 * Real moments are compared, so one that starts after 23:00 is proposed
 * the day after.
 */
export function isTimeToPropose(
  held: { day: string; startTime: string },
  now: Date,
): boolean {
  const start = momentOf(`${held.day}T${held.startTime}`);
  if (start === null) return false;
  const waited = now.getTime() - start.getTime();
  return waited >= PROPOSAL_WAIT_MINUTES * MINUTE_MS;
}

/** The first day whose activities still give proposals at a moment. */
export function firstProposedDay(now: Date): string {
  return daysAfter(campusDay(now), -PROPOSAL_DAYS);
}

/**
 * When proposals scheduled at a moment are announced: at 19.45 of that
 * day when it is 19.45 or earlier, and at 19.45 of the next day after it.
 */
export function proposalsAnnouncedAt(now: Date): Date {
  const today = campusDay(now);
  const hourOn = (day: string) =>
    new Date(`${day}T${PROPOSAL_ANNOUNCEMENT_TIME}:00+07:00`);
  const tonight = hourOn(today);
  return now <= tonight ? tonight : hourOn(daysAfter(today, 1));
}

/** What a resident missed that may be scheduled as a violation. */
export interface ViolationProposal {
  /** The count that holds the mark, one activity on one day, or the cleaning duty missed. */
  countId: string;
  studentId: string;
  name: string;
  nim: string;
  /** The dorm the resident lives in today. */
  dorm: DormId;
  day: string;
  activityName: string;
  mark: ProposedMark;
  /** How the list says what was missed, when not as the mark. */
  markWords?: string;
  typeId: string;
  typeName: string;
  /** The points of the type now. */
  points: number;
}
