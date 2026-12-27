import { campusDay } from "@/academic-periods/campus-day";
import { lettersIn } from "@/ui/letters-in";
import type { AppealStatus } from "./appeal-ids";
import { keptReductionReason } from "./reduction-rules";
import {
  BAM_CLARIFICATION,
  type Punishment,
  REMOVAL_DAYS,
  REMOVAL_REASON_MAX_LENGTH,
  REMOVAL_REASON_MIN_LENGTH,
} from "./violation-ids";
import { appealEndOf, fileCountsFrom } from "./violation-status";

/*
 * The rules of "Hapus (salah input)" of a dorm violation, apart from the
 * database. Read by the forms in the browser, so nothing here may take
 * from the database code.
 */

export const REMOVAL_REASON_TOO_SHORT = `Alasan minimal ${REMOVAL_REASON_MIN_LENGTH} karakter.`;
export const REMOVAL_REASON_TOO_LONG = `Alasan paling banyak ${REMOVAL_REASON_MAX_LENGTH} karakter.`;

/** The Alasan as it is kept: without spaces around it. */
export const keptRemovalReason = keptReductionReason;

/** What is wrong with the Alasan, in words, or null. */
export function removalReasonFault(sent: string): string | null {
  const letters = lettersIn(keptRemovalReason(sent));
  if (letters < REMOVAL_REASON_MIN_LENGTH) return REMOVAL_REASON_TOO_SHORT;
  if (letters > REMOVAL_REASON_MAX_LENGTH) return REMOVAL_REASON_TOO_LONG;
  return null;
}

/** What a violation is to its removal. */
export interface RemovedViolation {
  announcedAt: Date;
  enteredAt: Date;
  /** Whether it came from a violation file, which has no Masa advokasi. */
  fromFile: boolean;
  /** The account that entered it. */
  enteredBy: string;
  cancelledAt: Date | null;
  reducedAt: Date | null;
  clearedAt: Date | null;
  removedAt: Date | null;
  punishment: Punishment;
  appeal: AppealStatus | null;
  /** When its appeal was decided, or null while it waits or without one. */
  appealDecidedAt: Date | null;
  /**
   * When the latest SP of its resident in the semester of the violation
   * was issued, or null without one.
   */
  latestLetterAt: Date | null;
}

/** What of a violation tells whether an SP issued counted it. */
export type LetterFacts = Pick<
  RemovedViolation,
  | "announcedAt"
  | "enteredAt"
  | "fromFile"
  | "punishment"
  | "appeal"
  | "appealDecidedAt"
  | "latestLetterAt"
>;

/** What the roles of an account let it remove. */
export interface RemovalRights {
  /** What it entered itself, on the campus day of the announcement. */
  entered: boolean;
  /** Any violation, up to 7 days after its announcement: BAM - KI and BAM - Kabid Sisfo. */
  any: boolean;
}

/**
 * Whether an account may remove a violation at a moment: only once it is
 * announced and not cancelled, never once reduced, cleared, removed or counted
 * in an SP issued already, and only within the time its rights allow.
 */
export type RemovalStanding =
  | "removable"
  | "removed"
  | "not_announced"
  | "reduced"
  | "cleared"
  | "in_letter"
  | "not_allowed"
  | "too_late";

const DAY_MS = 24 * 60 * 60 * 1000;

function withinRemovalDays(announcedAt: Date, now: Date): boolean {
  return now.getTime() <= announcedAt.getTime() + REMOVAL_DAYS * DAY_MS;
}

function upWithoutAppealAt({
  announcedAt,
  enteredAt,
  fromFile,
}: LetterFacts): Date {
  if (!fromFile) return appealEndOf(announcedAt);
  const countsFrom = fileCountsFrom(announcedAt);
  return enteredAt > countsFrom ? enteredAt : countsFrom;
}

/**
 * When a violation went up to Pengelola Asrama: its appeal time over
 * without an appeal, or its appeal rejected; null while it has not, and
 * for Klarifikasi ke BAM, which never goes up. One from a violation file
 * went up once Masa advokasi BAM was over, or when the file was saved if
 * that is later: no SP before that could count it.
 */
function wentUpAt(violation: LetterFacts): Date | null {
  if (violation.punishment === BAM_CLARIFICATION) return null;
  if (violation.appeal === null) return upWithoutAppealAt(violation);
  if (violation.appeal === "rejected") return violation.appealDecidedAt;
  return null;
}

/**
 * Whether an SP of the semester of the violation counted it: one was
 * issued once the violation had gone up to Pengelola Asrama.
 */
export function isCountedInLetter(violation: LetterFacts): boolean {
  const { latestLetterAt } = violation;
  if (latestLetterAt === null) return false;
  const upAt = wentUpAt(violation);
  if (upAt === null) return false;
  return upAt <= latestLetterAt;
}

function onAnnouncementDay(announcedAt: Date, now: Date): boolean {
  return campusDay(now) === campusDay(announcedAt);
}

export function removalStanding(
  violation: RemovedViolation,
  actorId: string,
  rights: RemovalRights,
  now: Date,
): RemovalStanding {
  if (violation.removedAt !== null) return "removed";
  if (violation.cancelledAt !== null) return "not_announced";
  if (now < violation.announcedAt) return "not_announced";
  if (violation.reducedAt !== null) return "reduced";
  if (violation.clearedAt !== null) return "cleared";
  if (isCountedInLetter(violation)) return "in_letter";
  const entered = rights.entered && violation.enteredBy === actorId;
  if (rights.any && withinRemovalDays(violation.announcedAt, now)) {
    return "removable";
  }
  if (entered && onAnnouncementDay(violation.announcedAt, now)) {
    return "removable";
  }
  if (!rights.any && !entered) return "not_allowed";
  return "too_late";
}
