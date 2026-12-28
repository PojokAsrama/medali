import { isCountedInLetter, type LetterFacts } from "./removal-rules";

/*
 * The rules of "Batalkan" on an upload of a violation file, apart from
 * the database. Read by the screen parts in the browser, so nothing here
 * may take from the database code.
 */

/** How many days after its saving an upload may be cancelled. */
export const UPLOAD_CANCEL_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whether an upload may be cancelled at a moment: once, within 7 days. */
export function isUploadCancellable(
  upload: { enteredAt: Date; cancelledAt: Date | null },
  now: Date,
): boolean {
  if (upload.cancelledAt !== null) return false;
  const lastMoment = upload.enteredAt.getTime() + UPLOAD_CANCEL_DAYS * DAY_MS;
  return now.getTime() <= lastMoment;
}

/** A row of an upload still in force, as its cancel sees it. */
export interface CancelledRow extends LetterFacts {
  reducedAt: Date | null;
  clearedAt: Date | null;
}

/**
 * What "Batalkan" does to a row still in force: one not announced yet is
 * cancelled, as "Batalkan" on Jadwal publikasi does, and one announced is
 * removed, as "Hapus (salah input)" does. A row Pengelola Asrama reduced,
 * one cleared, or one an SP issued counted, cannot be taken out, so it stops the
 * whole cancel.
 */
export function rowCancelStep(
  row: CancelledRow,
  now: Date,
): "cancel" | "remove" | "reduced" | "cleared" | "in_letter" {
  if (now < row.announcedAt) return "cancel";
  if (row.reducedAt !== null) return "reduced";
  if (row.clearedAt !== null) return "cleared";
  if (isCountedInLetter(row)) return "in_letter";
  return "remove";
}
