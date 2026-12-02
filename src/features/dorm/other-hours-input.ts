import type { Parsed } from "@/parsed";
import type { ActivityPattern, OtherHours } from "./activity-ids";
import { WEEKDAY_WORDS } from "./activity-words";

/** An hour and minute as a time field sends it, such as 07:30. */
export const HOUR_AND_MINUTE = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** At most one row for each day of the week. */
const OTHER_HOURS_MAX_ROWS = 7;

/** A tick of a day in a row: the row's place, then the day, as "1:6". */
const ROW_AND_WEEKDAY = /^(\d{1,2}):([0-6])$/;

/** "Jam lain pada hari tertentu" as the browser sends it. */
export interface SentOtherHours {
  /** Each ticked day, with the place of its row: "0:6" is Sabtu of row 0. */
  otherWeekdays: string[];
  /** Mulai and Selesai of each row, in the order of the rows. */
  otherStartTimes: string[];
  otherEndTimes: string[];
}

/** When the activity takes place, as already checked. */
interface Repeat {
  pattern: ActivityPattern;
  weekdays: number[];
}

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

const INCOMPLETE = refused(
  "Jam lain pada hari tertentu tidak lengkap. Muat ulang halaman.",
);

/** The ticked days of each row, each once and in order. */
function weekdaysOfRows(sent: string[], rows: number): number[][] | null {
  const ticked = Array.from({ length: rows }, () => new Set<number>());
  for (const tick of sent) {
    const match = ROW_AND_WEEKDAY.exec(tick);
    const row = match ? ticked[Number(match[1])] : undefined;
    if (!match || !row) return null;
    row.add(Number(match[2]));
  }
  return ticked.map((days) => [...days].sort((a, b) => a - b));
}

function takesPlace(repeat: Repeat, weekday: number): boolean {
  return repeat.pattern === "daily" || repeat.weekdays.includes(weekday);
}

function parseRow(
  weekdays: number[],
  startTime: string,
  endTime: string,
): Parsed<OtherHours> {
  if (weekdays.length === 0) {
    return refused("Centang minimal satu hari pada setiap baris jam lain.");
  }
  if (!HOUR_AND_MINUTE.test(startTime)) {
    return refused("Isi jam mulai pada jam lain, misalnya 07:30.");
  }
  if (!HOUR_AND_MINUTE.test(endTime)) {
    return refused("Isi jam selesai pada jam lain, misalnya 08:30.");
  }
  if (endTime <= startTime) {
    return refused("Jam selesai pada jam lain harus setelah jam mulai.");
  }
  return { ok: true, value: { weekdays, startTime, endTime } };
}

/** Why the days of the rows do not fit the activity, or null if they do. */
function wrongDays(rows: OtherHours[], repeat: Repeat): Parsed<never> | null {
  const seen = new Set<number>();
  for (const { weekdays } of rows) {
    for (const weekday of weekdays) {
      const words = WEEKDAY_WORDS[weekday];
      if (!takesPlace(repeat, weekday)) {
        return refused(
          `${words} bukan hari kegiatan ini. Hapus centang ${words} di jam lain.`,
        );
      }
      if (seen.has(weekday)) {
        return refused(`${words} dicentang di lebih dari satu baris jam lain.`);
      }
      seen.add(weekday);
    }
  }
  return null;
}

/**
 * Checks "Jam lain pada hari tertentu": only for a daily or weekly
 * activity, at most 7 rows, each with at least one day the activity
 * takes place on, no day in two rows, and an end hour after its start.
 */
export function parseOtherHours(
  sent: SentOtherHours,
  repeat: Repeat,
): Parsed<OtherHours[]> {
  const count = sent.otherStartTimes.length;
  const isEmpty = count === 0 && sent.otherWeekdays.length === 0;
  if (isEmpty && sent.otherEndTimes.length === 0) {
    return { ok: true, value: [] };
  }
  if (repeat.pattern !== "daily" && repeat.pattern !== "weekly") {
    return refused(
      "Jam lain pada hari tertentu hanya untuk pola Harian atau Mingguan.",
    );
  }
  if (sent.otherEndTimes.length !== count) return INCOMPLETE;
  if (count > OTHER_HOURS_MAX_ROWS) {
    return refused(
      `Jam lain pada hari tertentu paling banyak ${OTHER_HOURS_MAX_ROWS} baris.`,
    );
  }
  const weekdays = weekdaysOfRows(sent.otherWeekdays, count);
  if (weekdays === null) return INCOMPLETE;
  const rows: OtherHours[] = [];
  for (const [place, days] of weekdays.entries()) {
    const start = sent.otherStartTimes[place] ?? "";
    const row = parseRow(days, start, sent.otherEndTimes[place] ?? "");
    if (!row.ok) return row;
    rows.push(row.value);
  }
  return wrongDays(rows, repeat) ?? { ok: true, value: rows };
}
