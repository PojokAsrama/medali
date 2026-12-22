import { WEEKDAY_WORDS } from "@/academic-periods/weekday-words";
import { weekdayOf } from "@/academic-periods/weekdays";

/*
 * The month of "Kalender konseling" as a grid of weeks. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** A month written as year-month, such as 2026-12, from the year 1000. */
const MONTH = /^([1-9]\d{3})-(0[1-9]|1[0-2])$/;

/** A month as the screens name it, such as Desember 2026. */
const MONTH_TITLE = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Senin to Minggu, the columns of the grid. */
export const COLUMN_WORDS = [1, 2, 3, 4, 5, 6, 0].map(
  (weekday) => WEEKDAY_WORDS[weekday] ?? "",
);

function partsOf(month: string): { year: number; month: number } {
  const found = MONTH.exec(month);
  if (!found) throw new Error(`Not a month: ${month}`);
  return { year: Number(found[1]), month: Number(found[2]) };
}

function written(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

/** Whether a text is a month written as year-month. */
export function isMonth(text: string): boolean {
  return MONTH.test(text);
}

/** The month of a day written as year-month-day. */
export function monthOfDay(day: string): string {
  return day.slice(0, 7);
}

/** The month a number of months after another; before it when negative. */
export function monthsAfter(month: string, count: number): string {
  const parts = partsOf(month);
  const index = parts.year * 12 + parts.month - 1 + count;
  return written(Math.floor(index / 12), (index % 12) + 1);
}

/** The first day of a month. */
export function firstDayOf(month: string): string {
  return `${month}-01`;
}

/** How many days a month has. */
export function daysIn(month: string): number {
  const parts = partsOf(month);
  return new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
}

/** The last day of a month. */
export function lastDayOf(month: string): string {
  return `${month}-${String(daysIn(month)).padStart(2, "0")}`;
}

/** A month as the screens name it, such as Desember 2026. */
export function monthTitle(month: string): string {
  const parts = partsOf(month);
  return MONTH_TITLE.format(Date.UTC(parts.year, parts.month - 1, 1));
}

/**
 * The weeks of a month from Senin to Minggu, each of seven places: a day
 * of the month, or null for a day of the month before or after.
 */
export function weeksOf(month: string): (string | null)[][] {
  const first = firstDayOf(month);
  const before = (weekdayOf(first) + 6) % 7;
  const places: (string | null)[] = Array.from({ length: before }, () => null);
  for (let date = 1; date <= daysIn(month); date += 1) {
    places.push(`${month}-${String(date).padStart(2, "0")}`);
  }
  while (places.length % 7 !== 0) places.push(null);
  const weeks: (string | null)[][] = [];
  for (let start = 0; start < places.length; start += 7) {
    weeks.push(places.slice(start, start + 7));
  }
  return weeks;
}
