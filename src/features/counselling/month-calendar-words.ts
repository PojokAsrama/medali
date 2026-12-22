import type { CalendarStatus } from "./month-calendar-view";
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
