/*
 * The weekdays a Konselor may be on duty, as the database keeps them: 1
 * for Senin to 5 for Jumat, as the counselling requests are. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

export const DUTY_DAYS = [1, 2, 3, 4, 5] as const;

export type DutyDay = (typeof DUTY_DAYS)[number];

/** The name of each weekday on screen. */
export const DUTY_DAY_NAMES: Record<DutyDay, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
};

/** Whether a value sent from outside is one of the weekdays. */
export function isDutyDay(value: unknown): value is DutyDay {
  return DUTY_DAYS.some((day) => day === value);
}

/** The days in their order, each once: what is kept and shown. */
export function inDayOrder(days: readonly DutyDay[]): DutyDay[] {
  return DUTY_DAYS.filter((day) => days.includes(day));
}

/**
 * The weekday of a day written as year-month-day: 1 for Senin to 5 for
 * Jumat, 0 for Minggu and 6 for Sabtu.
 */
export function weekdayNumberOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}
