import type { CounsellingHour } from "@/mental-health/schedule-ids";

/*
 * What "Kalender konseling" shows. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/** The statuses on the calendar: those that wait, then the one agreed. */
export const CALENDAR_STATUSES = [
  "submitted",
  "proposed",
  "reschedule_asked",
  "scheduled",
] as const;

export type CalendarStatus = (typeof CALENDAR_STATUSES)[number];

/** Whether a status is one the calendar shows. */
export function isCalendarStatus(status: string): status is CalendarStatus {
  return (CALENDAR_STATUSES as readonly string[]).includes(status);
}

/** One request on a day of the calendar. */
export interface CalendarMark {
  id: string;
  /** The day written as year-month-day. */
  day: string;
  hour: CounsellingHour;
  /** The student's name. */
  name: string;
  status: CalendarStatus;
}

/** "Kalender konseling" of one month. */
export interface CalendarMonth {
  /** The month shown, written as year-month. */
  month: string;
  /** Today on campus, written as year-month-day. */
  today: string;
  /** The requests of the month, by day and hour. */
  marks: CalendarMark[];
}

/** Whether a request still waits for a time, as "Pengajuan" shows it. */
export function isWaiting(status: CalendarStatus): boolean {
  return status !== "scheduled";
}
