import type { AttendanceStatus } from "./attendance-status";
import type { ClarificationCard } from "./clarification-card";
import type { VerificationCard } from "./verification-card";

/*
 * Which proof files of Kegiatan karakter may be removed from the screens
 * that check them. Read by the cards in the browser, so nothing here may
 * take from the database code.
 */

/** Only the photo of a validated attendance, shown as Hadir, may be removed. */
export const REMOVABLE_PHOTO_STATUS = "valid" satisfies AttendanceStatus;

/** Only the attachment of an accepted clarification may be removed. */
export const REMOVABLE_ATTACHMENT_STATUS =
  "accepted" satisfies ClarificationCard["status"];

/** Whether a photo card offers "Hapus foto": validated, with its photo still kept. */
export function mayRemovePhoto(
  card: Pick<VerificationCard, "status" | "hasPhoto">,
): boolean {
  return card.status === REMOVABLE_PHOTO_STATUS && card.hasPhoto;
}

/** Whether a clarification card offers "Hapus lampiran": accepted, with its file still kept. */
export function mayRemoveAttachment(
  card: Pick<ClarificationCard, "status" | "file">,
): boolean {
  return card.status === REMOVABLE_ATTACHMENT_STATUS && card.file !== null;
}
