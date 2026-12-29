import type { DormId } from "@/dorms/dorms";

/*
 * A violation without a type as "Pelanggaran belum berjenis" shows it.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

export interface UntypedViolation {
  id: string;
  studentId: string;
  day: string;
  name: string;
  nim: string;
  dorm: DormId;
  /** The reason as it was typed. */
  reason: string;
}
