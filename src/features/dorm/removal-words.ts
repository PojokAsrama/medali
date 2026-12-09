import { shownDay } from "@/ui/day";

/*
 * How "Hapus (salah input)" of a dorm violation is said on screen. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

export const REMOVE_BUTTON = "Hapus (salah input)";

export const REMOVAL_REASON_LABEL = "Alasan";

export const REMOVAL_REASON_EXAMPLE = "Misalnya: salah memilih mahasiswa";

/** Asked before a violation is removed. */
export function removeQuestion(day: string, name: string): string {
  return `Hapus pelanggaran ${shownDay(day)} milik ${name} karena salah input? Pelanggaran tidak lagi tampil di pengumuman dan tidak dihitung. Penghapusan tidak dapat dibatalkan.`;
}

/** Said once a violation is removed. */
export function removedWords(day: string): string {
  return `Pelanggaran ${shownDay(day)} dihapus dari pengumuman, rekap, dan hitungan pelanggaran.`;
}

export const NO_REMOVALS = "Belum ada penghapusan pada semester ini.";
