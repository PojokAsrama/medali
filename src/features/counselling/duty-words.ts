import { DUTY_DAY_NAMES, type DutyDay } from "./duty-days";

/*
 * The words of "Konselor yang bertugas". Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

export const DUTY_HEADING = "Konselor yang bertugas";

export const NO_COUNSELLOR =
  "Belum ada akun dengan peran Konselor. Peran diberikan di Pengaturan, Pengguna dan peran.";

export const NOT_ON_DUTY = "Tidak bertugas";

/** "Hari bertugas" in words: the day names, or "Tidak bertugas". */
export function dutyDaysLine(days: readonly DutyDay[]): string {
  if (days.length === 0) return NOT_ON_DUTY;
  return days.map((day) => DUTY_DAY_NAMES[day]).join(", ");
}
