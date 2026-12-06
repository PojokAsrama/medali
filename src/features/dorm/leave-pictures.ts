import type { LeaveStatus } from "./leave-ids";

/*
 * What the screens say once the pictures of a leave were removed from
 * the file storage. Read by the screen parts in the browser, so nothing
 * here may take from the database code.
 */

/** Said by the address of a picture that was removed. */
export const PICTURE_REMOVED = "Lampiran sudah dihapus.";

export const PHOTOS_REMOVED = "Foto dihapus setelah kembali tepat waktu";

/** What happened to a leave that removed its picture. */
const REMOVED_AFTER: Partial<Record<LeaveStatus, string>> = {
  approved: "disetujui",
  completed: "disetujui",
  rejected: "ditolak",
  cancelled: "dibatalkan",
};

/** Why the picture of a leave is gone, or null while it is kept. */
export function attachmentRemovedWords(leave: {
  status: LeaveStatus;
  fileRemovedAt: Date | null;
}): string | null {
  if (leave.fileRemovedAt === null) return null;
  const after = REMOVED_AFTER[leave.status];
  if (after === undefined) return PICTURE_REMOVED;
  return `Lampiran dihapus setelah izin ${after}`;
}

/** Why the photos of leaving and of the return are gone, or null while they are kept. */
export function photosRemovedWords(
  photosRemovedAt: Date | null,
): string | null {
  return photosRemovedAt === null ? null : PHOTOS_REMOVED;
}
