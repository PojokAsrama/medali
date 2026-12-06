import { and, eq, isNotNull, isNull, not, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { activityAttendances } from "@/db/schema";
import type { FileStore } from "@/files/file-store";
import { finishMarked } from "@/proof-files/finish-marked";
import { keepsFile, PROOF_SOURCES } from "@/proof-files/proof-sources";
import { CARD_NOT_FOUND, readCard } from "./decide-attendance";
import { REMOVABLE_PHOTO_STATUS } from "./removable-proofs";
import type { DecisionAnswer } from "./verification-card";

export const REMOVE_PHOTO_NOT_ALLOWED =
  "Anda tidak berhak menghapus foto presensi.";
export const PHOTO_NOT_REMOVABLE =
  "Hanya foto presensi yang sudah divalidasi yang dapat dihapus.";
export const NO_PHOTO_STORAGE =
  "Penyimpanan berkas tidak tersedia di sini. Tidak ada foto yang dihapus.";
export const PHOTO_REMOVAL_STOPPED =
  "Penghapusan berhenti sebelum selesai. Tekan Hapus semua foto tervalidasi lagi untuk menyelesaikannya.";
export const PHOTO_REMOVED = "Foto dihapus.";

const PHOTOS = PROOF_SOURCES.attendance_photo;

/** An attendance whose photo may be removed: a validated card of a schedule that stands. */
const REMOVABLE = and(
  eq(activityAttendances.status, REMOVABLE_PHOTO_STATUS),
  isNotNull(activityAttendances.sentAt),
  not(PHOTOS.isScheduleRemoved),
);

/**
 * Marks the removable photos that are still kept, so none of them is
 * served again. `only` narrows them to some attendances. Gives back how
 * many were marked.
 */
async function markPhotos(
  db: Database,
  only: SQL | undefined,
  at: Date,
): Promise<number> {
  const marked = await db
    .update(activityAttendances)
    .set({ fileRemovedAt: at })
    .where(
      and(
        REMOVABLE,
        keepsFile(PHOTOS),
        isNull(activityAttendances.fileRemovedAt),
        only,
      ),
    )
    .returning({ id: activityAttendances.id });
  return marked.length;
}

/**
 * Marks the removable photos, then removes them from the storage and
 * clears their places. A photo marked by an earlier press that stopped
 * is finished too. Gives back how many left the storage, or that the
 * storage stopped.
 */
async function removePhotos(
  db: Database,
  store: FileStore,
  only: SQL | undefined,
  at: Date,
): Promise<number | "stopped"> {
  await markPhotos(db, only, at);
  return finishMarked(db, store, PHOTOS, and(REMOVABLE, only));
}

function refused(error: string): DecisionAnswer {
  return { state: { error, done: null }, card: null };
}

/**
 * "Hapus foto" on one card: removes the photo of a validated attendance
 * from the file storage, while the attendance stays Hadir with who
 * validated it. Anyone without the right is refused before anything is
 * read, and so is a photo that is not validated. The answer holds the
 * card as it stands afterwards. `attendanceId` comes from outside and is
 * not trusted.
 */
export async function removeValidatedPhoto(
  db: Database,
  store: FileStore | null,
  account: AccountForAccess,
  attendanceId: string,
  at: Date,
): Promise<DecisionAnswer> {
  if (!may(account.roles, "remove_validated_attendance_photos")) {
    return refused(REMOVE_PHOTO_NOT_ALLOWED);
  }
  if (!isUuid(attendanceId)) return refused(CARD_NOT_FOUND);
  const before = await readCard(db, attendanceId, store !== null);
  if (before === null) return refused(CARD_NOT_FOUND);
  if (before.status !== REMOVABLE_PHOTO_STATUS) {
    return { state: { error: PHOTO_NOT_REMOVABLE, done: null }, card: before };
  }
  if (store === null) {
    return { state: { error: NO_PHOTO_STORAGE, done: null }, card: before };
  }
  const only = eq(activityAttendances.id, attendanceId);
  const removed = await removePhotos(db, store, only, at);
  const card = await readCard(db, attendanceId, true);
  if (removed === "stopped") {
    return { state: { error: PHOTO_REMOVAL_STOPPED, done: null }, card };
  }
  return { state: { error: null, done: PHOTO_REMOVED }, card };
}
