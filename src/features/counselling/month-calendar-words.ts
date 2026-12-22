import { weekdayOf } from "@/academic-periods/weekdays";
import { shownDay } from "@/ui/day";
import type { CalendarStatus } from "./month-calendar-view";
import { WEEKDAY_WORDS } from "./month-grid";
import { SCHEDULE_STATUS_WORDS } from "./schedule-words";

/*
 * The words of "Kalender konseling". Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

export const CALENDAR_TITLE = "Kalender konseling";

/** The two colours of the legend. */
export const WAITING_WORDS = "Pengajuan";
export const AGREED_WORDS = "Dijadwalkan";

export const EARLIER_MONTH = "Bulan sebelumnya";
export const LATER_MONTH = "Bulan berikutnya";
export const THIS_MONTH = "Bulan ini";

/** What a mark says beside its hour and name, such as "Diajukan". */
export function markStatusWords(status: CalendarStatus): string {
  return SCHEDULE_STATUS_WORDS[status];
}

/** Above the one request a mark leads to, in "Jadwal konseling". */
export const ALONE_WORDS = "Menampilkan satu jadwal dari kalender.";
export const WHOLE_LIST_WORDS = "Tampilkan semua jadwal";

/** On a phone, a month with no request. */
export const NO_MARKS = "Tidak ada jadwal konseling pada bulan ini.";

/** A day of the list on a phone, such as Senin, 21 Des 2026. */
export function listDayTitle(day: string): string {
  const weekday = WEEKDAY_WORDS[(weekdayOf(day) + 6) % 7];
  return `${weekday}, ${shownDay(day)}`;
}
