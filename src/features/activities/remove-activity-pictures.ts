import { and, eq, inArray, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { activityAttendances } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FileStore } from "@/files/file-store";
import { removedFromStorage } from "@/files/removed-from-storage";
import type { PictureRemoval } from "./picture-removal";

const FAILURE = "Kegiatan karakter pictures were not all removed.";

/**
 * Marks the kept photos among `which` as removed for `reason`, so none
 * is served again. A photo already removed, as old proof among them,
 * keeps its mark.
 */
async function markPhotos(
  db: Database,
  reason: PictureRemoval,
  which: SQL | undefined,
): Promise<void> {
  await db
    .update(activityAttendances)
    .set({ fileRemovedAt: WRITTEN_NOW, fileRemovedFor: reason })
    .where(
      and(
        which,
        isNotNull(activityAttendances.photoKey),
        isNull(activityAttendances.fileRemovedAt),
      ),
    );
}

/**
 * Removes from the storage the photos among `which` that were marked once
 * no longer needed, and clears where each was kept once it is gone. Stops
 * at the first that fails. Those marked as old proof are left to
 * "Berkas bukti".
 */
async function finishPhotos(
  db: Database,
  store: FileStore,
  which: SQL | undefined,
): Promise<void> {
  const marked = await db
    .select({ id: activityAttendances.id, key: activityAttendances.photoKey })
    .from(activityAttendances)
    .where(
      and(
        which,
        isNotNull(activityAttendances.fileRemovedFor),
        isNotNull(activityAttendances.photoKey),
      ),
    );
  for (const { id, key } of marked) {
    if (key === null) continue;
    if (!(await removedFromStorage(store, [key], FAILURE))) return;
    await db
      .update(activityAttendances)
      .set({ photoKey: null })
      .where(eq(activityAttendances.id, id));
  }
}

/**
 * Removes the photo of every attendance among `which`, or of all
 * attendance when it is not given, that counts as Hadir or Dispensasi:
 * validated by Pegawai UPK, or recorded by hand over it. The attendance
 * keeps its row and status, with when and why the photo was removed.
 * Each is first marked, so it is never served again, and its place is
 * cleared only once it is gone: a storage that fails leaves it marked,
 * which the next start of the app finishes. Nothing is done where file
 * keeping is off.
 */
export async function removeValidatedPhotos(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  const counts = inArray(activityAttendances.status, ["valid", "dispensation"]);
  await markPhotos(db, "validated", and(which, counts));
  await finishPhotos(db, store, which);
}
