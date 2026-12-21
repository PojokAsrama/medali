import type { ViolationFollowUp, ViolationLevel } from "./violation-type-ids";

/*
 * A type of "Jenis pelanggaran" as the screen gets it. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

export interface ViolationTypeRow {
  id: string;
  /** Kode, by which a violation file names the type. */
  code: string;
  name: string;
  level: ViolationLevel;
  points: number;
  followUp: ViolationFollowUp;
  active: boolean;
  /** The version of the row, which a change sends back. */
  version: string;
}
