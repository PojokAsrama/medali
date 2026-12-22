import { idParam, type SearchParams } from "@/ui/search-params";
import { STUDENTS_ADDRESS } from "./schedule-address";

/*
 * The student "Tindak lanjuti" of a referral and "Buka" of "Daftar
 * Mahasiswa yang Dipublikasikan" pick on the tab "Daftar Mahasiswa".
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

const PICK_PARAM = "pilih";

/** The tab "Daftar Mahasiswa" with this student picked. */
export function studentPickAddress(studentId: string): string {
  const search = new URLSearchParams({ [PICK_PARAM]: studentId });
  return `${STUDENTS_ADDRESS}?${search}`;
}

/** The student the address asks to pick, unchecked, or null for none. */
export function readPickParam(params: SearchParams): string | null {
  return idParam(params[PICK_PARAM]);
}
