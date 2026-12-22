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

export const DUTY_NOT_ALLOWED =
  "Hanya Kepala Unit yang dapat mengatur konselor yang bertugas.";

export const DUTY_CHANGED_SINCE =
  "Jadwal bertugas konselor ini sudah diubah lebih dulu. Daftar ini menampilkan hari terbaru.";

export const NOT_A_COUNSELLOR =
  "Akun ini tidak lagi berperan Konselor. Daftar ini menampilkan data terbaru.";

export const DAYS_NOT_VALID = "Pilih hari Senin sampai Jumat saja.";

export function dutySaved(name: string): string {
  return `Jadwal bertugas ${name} disimpan.`;
}

export const CHOSEN_NOT_ON_DUTY =
  "Konselor ini tidak bertugas pada hari itu. Pilih konselor lain.";

export const ANY_COUNSELLOR = "Siapa saja yang tersedia";

export const NO_COUNSELLOR_ON_DAY =
  "Tidak ada konselor yang bertugas pada hari itu.";

/** Said on a request for another Konselor, and when another presses on it. */
export function onlyChosenMay(name: string): string {
  return `Hanya ${name} yang dapat menyetujui atau mengusulkan waktu.`;
}

/** "Untuk" of a free request on "Jadwal konseling". */
export const ANY_COUNSELLOR_SHORT = "Siapa saja";
