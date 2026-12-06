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

export const PHOTO_CANNOT_BE_UNDONE =
  "Foto yang dihapus tidak dapat dikembalikan.";

/** What "Hapus foto" asks before the photo of a student goes. */
export function photoQuestion(name: string): string {
  return `Hapus foto presensi ${name}?\n${PHOTO_CANNOT_BE_UNDONE}`;
}

/** The press that removes every validated photo still kept. */
export function removeAllPhotosWords(photos: number): string {
  return `Hapus semua foto tervalidasi (${photos.toLocaleString("id-ID")})`;
}

/** What "Hapus semua foto tervalidasi (n)" asks before the photos go. */
export function allPhotosQuestion(photos: number): string {
  const count = photos.toLocaleString("id-ID");
  return `Hapus ${count} foto presensi yang sudah divalidasi?\n${PHOTO_CANNOT_BE_UNDONE}`;
}

export function photosRemovedWords(photos: number): string {
  return `${photos.toLocaleString("id-ID")} foto dihapus.`;
}

export const ATTACHMENT_CANNOT_BE_UNDONE =
  "Lampiran yang dihapus tidak dapat dikembalikan.";

/** What "Hapus lampiran" asks before the attachment of a student goes. */
export function attachmentQuestion(name: string): string {
  return `Hapus lampiran klarifikasi ${name}?\n${ATTACHMENT_CANNOT_BE_UNDONE}`;
}

/** The press that removes every accepted attachment still kept. */
export function removeAllAttachmentsWords(files: number): string {
  return `Hapus semua lampiran diterima (${files.toLocaleString("id-ID")})`;
}

/** What "Hapus semua lampiran diterima (n)" asks before the attachments go. */
export function allAttachmentsQuestion(files: number): string {
  const count = files.toLocaleString("id-ID");
  return `Hapus ${count} lampiran klarifikasi yang sudah diterima?\n${ATTACHMENT_CANNOT_BE_UNDONE}`;
}

export function attachmentsRemovedWords(files: number): string {
  return `${files.toLocaleString("id-ID")} lampiran dihapus.`;
}
