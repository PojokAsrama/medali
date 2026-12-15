import type { AttendanceStatus } from "./attendance-status";
import type { ClarificationStatus } from "./clarification-reasons";
import { historyStatus } from "./history-status";
import { type UploadRange, uploadDeadline } from "./upload-range";

/*
 * Read by the student's history in the browser, so nothing here may take
 * from the database code.
 */

/** The old limit in days, still named on screen until its words change. */
export const CLARIFICATION_DAYS = 7;

/** A semester, as far as the clarification time of its schedules goes by it. */
export interface ClarificationSemester {
  startsOn: string;
  endsOn: string;
  /** The day on campus it was closed with "Tutup semester", or null. */
  closedOn: string | null;
}

/**
 * The semester a schedule belongs to: the one that holds its last upload
 * day, or the next one when that day falls between two. Null when no
 * semester is stored on or after that day. Semesters never overlap, so
 * it is the first one that has not ended by that day.
 */
export function semesterOfSchedule<
  Semester extends Pick<ClarificationSemester, "startsOn" | "endsOn">,
>(semesters: readonly Semester[], range: UploadRange): Semester | null {
  const lastUploadDay = uploadDeadline(range);
  let found: Semester | null = null;
  for (const semester of semesters) {
    if (semester.endsOn < lastUploadDay) continue;
    if (found === null || semester.startsOn < found.startsOn) {
      found = semester;
    }
  }
  return found;
}

/**
 * Whether the clarification time of a schedule is open on a day on
 * campus: up to the end of the last day of its semester, unless that
 * semester was closed with "Tutup semester" by then. A closing is only
 * stored once made, so from the day it was made the time is over. With
 * no semester stored for the schedule yet, no end is known, and it stays
 * open. It has no first day of its own: whether there is something to
 * clarify is told from the attendance.
 */
export function clarificationTimeOpen(
  range: UploadRange,
  today: string,
  semesters: readonly ClarificationSemester[],
): boolean {
  const semester = semesterOfSchedule(semesters, range);
  if (semester === null) return true;
  const isClosed = semester.closedOn !== null && semester.closedOn <= today;
  if (isClosed) return false;
  return today <= semester.endsOn;
}

/**
 * Whether an attendance is one a student may ask a clarification for:
 * their newest photo was rejected, or they sent nothing and the upload
 * time has closed. `attendance` is the status of their newest attendance
 * at the schedule, null being nothing sent.
 */
export function mayBeClarified(
  attendance: AttendanceStatus | null,
  range: UploadRange,
  today: string,
): boolean {
  const status = historyStatus(attendance, range, today);
  return status === "absent" || status === "rejected";
}

/** The file a student sent with a clarification, as far as their row names it. */
export interface SentClarificationFile {
  /** The key of the clarification, which its file is asked by. */
  clarificationId: string;
  name: string;
}

/** The newest clarification of a student for a schedule, as far as their row shows it. */
export interface ShownClarification {
  status: ClarificationStatus;
  /** What Penilai Mahasiswa noted. Empty when nothing was noted. */
  note: string;
  /** Null when no file of it is kept here. */
  file: SentClarificationFile | null;
  /** What the row says once the file was removed, or null. */
  removed: string | null;
}

/** What can be done or read in the Klarifikasi cell of a row. */
export type ClarificationAction = "ask" | "ask_again" | "closed";

/** What the Klarifikasi cell of a row of the history shows. */
export interface ClarificationCell {
  /** The status of the newest clarification, or null when none was sent. */
  badge: ClarificationStatus | null;
  /** The note of a rejection, or empty. */
  note: string;
  /** The file of the newest clarification, or null with none to open. */
  file: SentClarificationFile | null;
  /** What the cell says once that file was removed, or null. */
  removed: string | null;
  action: ClarificationAction | null;
}

export const CLARIFICATION_BADGE_WORDS: Record<ClarificationStatus, string> = {
  submitted: "Klarifikasi diajukan",
  accepted: "Klarifikasi diterima",
  rejected: "Klarifikasi ditolak",
};

export const CLARIFICATION_ACTION_WORDS: Record<ClarificationAction, string> = {
  ask: "Ajukan klarifikasi",
  ask_again: "Ajukan ulang",
  closed: "Batas klarifikasi lewat",
};

/**
 * What the Klarifikasi cell of one schedule shows a student on a day on
 * campus. With a clarification sent, its status and its file, and after
 * a rejection its note and a second try while the attendance may still
 * be clarified and the time is open. With none sent, the first try where
 * the attendance may be clarified, or that the time is over.
 */
export function clarificationCell(parts: {
  attendance: AttendanceStatus | null;
  schedule: UploadRange;
  today: string;
  newest: ShownClarification | null;
  semesters: readonly ClarificationSemester[];
}): ClarificationCell {
  const { attendance, schedule, today, newest, semesters } = parts;
  const mayAsk = mayBeClarified(attendance, schedule, today);
  const isOpen = clarificationTimeOpen(schedule, today, semesters);
  if (newest === null) {
    const nothingSent = { badge: null, note: "", file: null, removed: null };
    if (!mayAsk) return { ...nothingSent, action: null };
    return { ...nothingSent, action: isOpen ? "ask" : "closed" };
  }
  const { file, removed } = newest;
  if (newest.status !== "rejected") {
    return { badge: newest.status, note: "", file, removed, action: null };
  }
  const mayAskAgain = mayAsk && isOpen;
  return {
    badge: "rejected",
    note: newest.note,
    file,
    removed,
    action: mayAskAgain ? "ask_again" : null,
  };
}

/** Whether a cell lets the student send a clarification. */
export function takesClarification(cell: ClarificationCell): boolean {
  return cell.action === "ask" || cell.action === "ask_again";
}
