import { BAM_CLARIFICATION, type Punishment } from "./violation-ids";

/*
 * The rules of "Putihkan (advokasi diterima)" of a dorm violation, apart
 * from the database. Read by the screen parts in the browser, so nothing
 * here may take from the database code.
 */

/** What a violation is to its clearing. */
export interface ClearedViolation {
  /** Whether it came from a violation file, whose appeals go through BAM. */
  fromFile: boolean;
  punishment: Punishment;
  announcedAt: Date;
  cancelledAt: Date | null;
  reducedAt: Date | null;
  removedAt: Date | null;
  clearedAt: Date | null;
}

/**
 * Whether a violation may be cleared at a moment: only one from a
 * violation file, once it is announced and not cancelled, removed,
 * reduced or cleared already. An SP that counted it does not stop it.
 */
export type ClearingStanding =
  | "clearable"
  | "cleared"
  | "reduced"
  | "not_from_file"
  | "not_announced";

export function clearingStanding(
  violation: ClearedViolation,
  now: Date,
): ClearingStanding {
  if (violation.cancelledAt !== null) return "not_announced";
  if (violation.removedAt !== null) return "not_announced";
  if (!violation.fromFile) return "not_from_file";
  if (violation.punishment === BAM_CLARIFICATION) return "not_from_file";
  if (violation.clearedAt !== null) return "cleared";
  if (violation.reducedAt !== null) return "reduced";
  if (now < violation.announcedAt) return "not_announced";
  return "clearable";
}
