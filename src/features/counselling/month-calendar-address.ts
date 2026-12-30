import { firstParam, idParam, type SearchParams } from "@/ui/search-params";
import { CALENDAR_ADDRESS } from "./schedule-address";

/*
 * The month of "Kalender konseling" in the address of the tab Kalender.
 * Read by the screen parts in the browser, so nothing here may take
 * from the database code.
 */

const MONTH_PARAM = "bulan";
const SCHEDULE_PARAM = "jadwal";

/** The place of "Jadwal konseling" on the tab, which the page scrolls to. */
export const SCHEDULES_PLACE = "jadwal-konseling";

/** The tab Kalender with the calendar of a month, or of the running one. */
export function calendarMonthAddress(month: string | null): string {
  if (month === null) return CALENDAR_ADDRESS;
  const search = new URLSearchParams({ [MONTH_PARAM]: month });
  return `${CALENDAR_ADDRESS}?${search}`;
}

/** The month the address asks for, or null for the running one. */
export function readCalendarMonth(params: SearchParams): string | null {
  const month = firstParam(params[MONTH_PARAM]);
  return month === "" ? null : month;
}

/**
 * The tab Kalender with the month of a mark kept, and "Jadwal konseling"
 * showing only its request, scrolled into view. The running month for
 * a request without a day.
 */
export function markAddress(month: string | null, scheduleId: string): string {
  const search = new URLSearchParams();
  if (month !== null) search.set(MONTH_PARAM, month);
  search.set(SCHEDULE_PARAM, scheduleId);
  return `${CALENDAR_ADDRESS}?${search}#${SCHEDULES_PLACE}`;
}

/** The whole of "Jadwal konseling" again, with the month kept. */
export function wholeListAddress(month: string | null): string {
  return `${calendarMonthAddress(month)}#${SCHEDULES_PLACE}`;
}

/** The request the address asks "Jadwal konseling" to show alone, if any. */
export function readAskedSchedule(params: SearchParams): string | null {
  return idParam(params[SCHEDULE_PARAM]);
}
