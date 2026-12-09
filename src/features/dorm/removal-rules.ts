import { campusDay } from "@/academic-periods/campus-day";
import { lettersIn } from "@/ui/letters-in";
import { keptReductionReason } from "./reduction-rules";
import {
  REMOVAL_DAYS,
  REMOVAL_REASON_MAX_LENGTH,
  REMOVAL_REASON_MIN_LENGTH,
} from "./violation-ids";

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
  /** The account that entered it. */
  enteredBy: string;
  cancelledAt: Date | null;
  reducedAt: Date | null;
  removedAt: Date | null;
}

/** What the roles of an account let it remove. */
export interface RemovalRights {
  /** What it entered itself, on the campus day of the announcement. */
  entered: boolean;
  /** Any violation, up to 7 days after its announcement: BAM - KI and BAM - Kabid Sisfo. */
  any: boolean;
}

/**
 * Whether an account may remove a violation at a moment: only once it is
 * announced and not cancelled, never once reduced or removed, and only
 * within the time its rights allow.
 */
export type RemovalStanding =
  | "removable"
  | "removed"
  | "not_announced"
  | "reduced"
  | "not_allowed"
  | "too_late";

const DAY_MS = 24 * 60 * 60 * 1000;

function withinRemovalDays(announcedAt: Date, now: Date): boolean {
  return now.getTime() <= announcedAt.getTime() + REMOVAL_DAYS * DAY_MS;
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
