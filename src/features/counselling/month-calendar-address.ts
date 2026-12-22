import { firstParam, type SearchParams } from "@/ui/search-params";
import { CALENDAR_ADDRESS } from "./schedule-address";

/*
 * The month of "Kalender konseling" in the address of the tab Kalender.
 * Read by the screen parts in the browser, so nothing here may take
 * from the database code.
 */

const MONTH_PARAM = "bulan";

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
