import type { DutyDay } from "./duty-days";

/*
 * "Konselor yang bertugas" as the screens show it. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

/** One Konselor with the days they are on duty and the last change. */
export interface DutyRow {
  accountId: string;
  /** The name with the title, such as "Indah Permatasari, M.Psi., Psikolog". */
  name: string;
  days: DutyDay[];
  /** Who changed the days last, with the title; none when never set. */
  changedBy: string | null;
  changedAt: Date | null;
}

/** Every account with the role Konselor, by name, and whether the reader may set them. */
export interface DutyList {
  rows: DutyRow[];
  maySet: boolean;
}

/** A Konselor a student may pick, with the weekdays they are on duty. */
export interface DutyChoice {
  id: string;
  /** The name with the title. */
  name: string;
  days: DutyDay[];
}
