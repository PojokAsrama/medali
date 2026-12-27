import { shownDay } from "@/ui/day";

/*
 * How "Putihkan (advokasi diterima)" of a dorm violation is said on
 * screen. Read by the screen parts in the browser, so nothing here may
 * take from the database code.
 */

export const CLEAR_BUTTON = "Putihkan (advokasi diterima)";

/** Said under Diputihkan, in place of the reason, which only its history shows. */
export const CLEARED_NOTE = "advokasi diterima BAM";

export const CLEARING_REASON_LABEL =
  "Alasan (jangan tulis data kesehatan atau data pribadi)";

export const CLEARING_REASON_EXAMPLE =
  "Misalnya: advokasi diterima BAM pada 29 Desember";

/** Asked before a violation is cleared. */
export function clearQuestion(day: string, name: string): string {
  return `Putihkan pelanggaran ${shownDay(day)} milik ${name} karena advokasinya diterima BAM? Poinnya tidak dihitung lagi. SP yang sudah terbit tidak ditarik.`;
}

/** Said once a violation is cleared. */
export function clearedWords(day: string): string {
  return `Pelanggaran ${shownDay(day)} diputihkan. Poinnya tidak dihitung lagi.`;
}

export const UNDO_CLEARING_QUESTION =
  "Batalkan pemutihan ini? Pelanggaran tampil lagi di pengumuman dan poinnya dihitung lagi.";

export const CLEARING_UNDONE =
  "Pemutihan dibatalkan. Pelanggaran kembali seperti sebelum diputihkan.";

export const NO_CLEARINGS = "Belum ada pemutihan pada semester ini.";

/** Under an SP in the box of a student: how many violations it counted were cleared since. */
export function clearedAfterWords(amount: number): string {
  return `${amount} pelanggaran yang dihitung dalam SP ini diputihkan setelah SP terbit.`;
}
