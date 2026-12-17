import { daysAfter } from "@/academic-periods/days-after";
import { daysBetween } from "@/academic-periods/days-between";
import { isDay } from "@/db/is-day";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import { lettersIn } from "@/ui/letters-in";
import { dayWords } from "./activity-words";
import {
  BREAK_MAX_DAYS,
  BREAK_REASON_MAX_LETTERS,
  BREAK_REASON_MIN_LETTERS,
} from "./cleaning-ids";
import {
  BREAK_DAYS_REFUSED,
  BREAK_ENDS_BEFORE_START,
  BREAK_IN_THE_PAST,
  BREAK_REASON_REFUSED,
  BREAK_TOO_LONG,
} from "./cleaning-messages";
import { parseDorm } from "./cleaning-place-input";

/*
 * The rules of "Libur pembersihan", apart from the database. Read by the
 * screen parts in the browser, so nothing here may take from the database
 * code.
 */

/** Days without cleaning in a dorm, with why. */
export interface CleaningBreak {
  dorm: DormId;
  startsOn: string;
  /** The last day of it. */
  endsOn: string;
  reason: string;
}

/** What "Liburkan" sends, not trusted. */
export type SentBreak = Record<keyof CleaningBreak, string>;

/**
 * A "Libur" as sent, checked: from today on, as a day gone by is never
 * changed, and at most a year long, as a longer one is a typing slip.
 */
export function parseBreak(
  sent: SentBreak,
  today: string,
): Parsed<CleaningBreak> {
  const dorm = parseDorm(sent.dorm);
  if (!dorm.ok) return dorm;
  const { startsOn, endsOn } = sent;
  if (!isDay(startsOn) || !isDay(endsOn)) return BREAK_DAYS_REFUSED;
  if (startsOn < today) return BREAK_IN_THE_PAST;
  if (endsOn < startsOn) return BREAK_ENDS_BEFORE_START;
  if (daysBetween(startsOn, endsOn) >= BREAK_MAX_DAYS) return BREAK_TOO_LONG;
  const reason = sent.reason.trim();
  const letters = lettersIn(reason);
  if (
    letters < BREAK_REASON_MIN_LETTERS ||
    letters > BREAK_REASON_MAX_LETTERS
  ) {
    return BREAK_REASON_REFUSED;
  }
  return { ok: true, value: { dorm: dorm.value, startsOn, endsOn, reason } };
}

/** The days of a "Libur": its one day, or its first and last day. */
export function breakDaysWords({
  startsOn,
  endsOn,
}: Pick<CleaningBreak, "startsOn" | "endsOn">): string {
  if (startsOn === endsOn) return dayWords(startsOn);
  return `${dayWords(startsOn)} sampai ${dayWords(endsOn)}`;
}

/** Every day of a "Libur" after a day. */
export function breakDaysAfter(
  { startsOn, endsOn }: Pick<CleaningBreak, "startsOn" | "endsOn">,
  after: string,
): string[] {
  const days: string[] = [];
  const next = daysAfter(after, 1);
  let day = startsOn > next ? startsOn : next;
  while (day <= endsOn) {
    days.push(day);
    day = daysAfter(day, 1);
  }
  return days;
}
