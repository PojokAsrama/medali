import { campusDay } from "@/academic-periods/campus-day";
import { WEEKDAY_WORDS } from "@/academic-periods/weekday-words";
import { weekdayOf } from "@/academic-periods/weekdays";
import { shownDay } from "@/ui/day";
import { FOLLOW_UP_NAMES, isHeldPunishment } from "./follow-up-ids";
import type { Punishment } from "./violation-ids";
import { PUNISHMENT_WORDS } from "./violation-words";

/** The mark of a follow-up BAM said was not carried out. */
export interface FollowUpMark {
  /** The day it was held. */
  heldDay: string;
  /** When someone pressed "Sudah dilaksanakan", or null while it is open. */
  closedAt: Date | null;
}

/** A day with its day of the week, such as Minggu, 27 Des 2026. */
export function shownWeekday(day: string): string {
  return `${WEEKDAY_WORDS[weekdayOf(day)]}, ${shownDay(day)}`;
}

/** The follow-up of a violation as BAM calls it, such as Binsik. */
export function followUpName(punishment: Punishment): string {
  if (isHeldPunishment(punishment)) return FOLLOW_UP_NAMES[punishment];
  return PUNISHMENT_WORDS[punishment];
}

/** "Binsik belum dilaksanakan · Minggu, 27 Des 2026", or that it is done and since when. */
export function followUpWords(
  punishment: Punishment,
  mark: FollowUpMark,
): string {
  const name = followUpName(punishment);
  if (mark.closedAt === null) {
    return `${name} belum dilaksanakan · ${shownWeekday(mark.heldDay)}`;
  }
  return `${name} sudah dilaksanakan · ${shownWeekday(campusDay(mark.closedAt))}`;
}

/** What "Sudah dilaksanakan" asks before it closes the mark. */
export function closeQuestion(punishment: Punishment, name: string): string {
  return `Tandai ${followUpName(punishment)} ${name} sudah dilaksanakan? Tanda ini tidak dapat dibatalkan.`;
}
