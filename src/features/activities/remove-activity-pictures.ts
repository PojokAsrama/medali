import { and, eq, inArray, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import { activityAttendances, activityClarifications } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FileStore } from "@/files/file-store";
import { removedFromStorage } from "@/files/removed-from-storage";
import type { PictureRemoval } from "./picture-removal";

const FAILURE = "Kegiatan karakter pictures were not all removed.";

/** A table whose rows keep one picture each, and where they say it was removed. */
interface PictureSource {
  table: PgTable;
  id: PgColumn;
  key: PgColumn;
  removedAt: PgColumn;
  removedFor: PgColumn;
  /** What clears where the picture was kept. */
  cleared: Record<string, null>;
}

const PHOTOS: PictureSource = {
  table: activityAttendances,
  id: activityAttendances.id,
  key: activityAttendances.photoKey,
  removedAt: activityAttendances.fileRemovedAt,
  removedFor: activityAttendances.fileRemovedFor,
  cleared: { photoKey: null },
};

const CLARIFICATION_FILES: PictureSource = {
  table: activityClarifications,
  id: activityClarifications.id,
  key: activityClarifications.fileKey,
  removedAt: activityClarifications.fileRemovedAt,
  removedFor: activityClarifications.fileRemovedFor,
  cleared: { fileKey: null },
};

/**
 * Marks the kept pictures among `which` as removed for `reason`, so none
 * is served again. One already removed, as old proof among them, keeps
 * its mark.
 */
async function mark(
  db: Database,
  source: PictureSource,
  reason: PictureRemoval,
  which: SQL | undefined,
): Promise<void> {
  await db
    .update(source.table)
    .set({ fileRemovedAt: WRITTEN_NOW, fileRemovedFor: reason })
    .where(and(which, isNotNull(source.key), isNull(source.removedAt)));
}

/**
 * Removes from the storage the pictures among `which` that were marked
 * once no longer needed, and clears where each was kept once it is gone.
 * Stops at the first that fails. Those marked as old proof are left to
 * "Berkas bukti".
 */
async function finish(
  db: Database,
  store: FileStore,
  source: PictureSource,
  which: SQL | undefined,
): Promise<void> {
  const marked = await db
    .select({ id: source.id, key: source.key })
    .from(source.table)
    .where(and(which, isNotNull(source.removedFor), isNotNull(source.key)));
  for (const { id, key } of marked) {
    if (typeof key !== "string") continue;
    if (!(await removedFromStorage(store, [key], FAILURE))) return;
    await db.update(source.table).set(source.cleared).where(eq(source.id, id));
  }
}

/*
 * Each removal below first marks its pictures, so none is served again,
 * and clears where each was kept only once it is gone: a storage that
 * fails leaves it marked, which the next start of the app finishes. Its
 * row keeps its status, with when and why the picture was removed.
 * Nothing is done where file keeping is off. `which` narrows it to some
 * rows; without it, every row that qualifies is taken.
 */

/**
 * Removes the photo of every attendance that counts as Hadir or
 * Dispensasi: validated by Pegawai UPK, or recorded by hand over it.
 */
export async function removeValidatedPhotos(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  const counts = inArray(activityAttendances.status, ["valid", "dispensation"]);
  await mark(db, PHOTOS, "validated", and(which, counts));
  await finish(db, store, PHOTOS, which);
}

/**
 * Removes the file of every clarification that Penilai Mahasiswa
 * accepted or rejected.
 */
export async function removeDecidedClarificationFiles(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  const decided = inArray(activityClarifications.status, [
    "accepted",
    "rejected",
  ]);
  const source = CLARIFICATION_FILES;
  await mark(db, source, "clarification_decided", and(which, decided));
  await finish(db, store, source, which);
}
