import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  type SQL,
  sql,
} from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import {
  activityAttendances,
  activityClarifications,
  activitySchedules,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FileStore } from "@/files/file-store";
import { removedFromStorage } from "@/files/removed-from-storage";
import { readClarificationSemesters } from "./clarification-semesters";
import { clarificationTimeOpen } from "./clarification-time";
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
 * Whether a clarification of the same student and schedule was decided
 * once the attendance was, and closed what the photo could be clarified
 * for. For a rejected photo, it was sent after the rejection: one about
 * an earlier photo leaves a later rejection open to a clarification of
 * its own. Any other attendance it decided itself, by accepting.
 */
const CLARIFICATION_DECIDED_SINCE = sql`exists (select 1 from ${activityClarifications} where ${activityClarifications.studentId} = ${activityAttendances.studentId} and ${activityClarifications.scheduleId} = ${activityAttendances.scheduleId} and ${activityClarifications.status} in ('accepted', 'rejected') and ${activityClarifications.decidedAt} >= ${activityAttendances.decidedAt} and (${activityClarifications.sentAt} >= ${activityAttendances.decidedAt} or ${activityAttendances.status} <> 'rejected'))`;

/** The kept rejected photos among `which` whose clarification time is over on `today`. */
async function rejectedPastClarification(
  db: Database,
  today: string,
  which: SQL | undefined,
): Promise<string[]> {
  const rows = await db
    .select({
      id: activityAttendances.id,
      endsOn: activitySchedules.endsOn,
      uploadCount: activitySchedules.uploadCount,
      uploadUnit: activitySchedules.uploadUnit,
    })
    .from(activityAttendances)
    .innerJoin(
      activitySchedules,
      eq(activitySchedules.id, activityAttendances.scheduleId),
    )
    .where(
      and(
        which,
        eq(activityAttendances.status, "rejected"),
        isNotNull(activityAttendances.photoKey),
        isNull(activityAttendances.fileRemovedAt),
      ),
    );
  if (rows.length === 0) return [];
  const semesters = await readClarificationSemesters(db);
  const over = rows.filter(
    (row) => !clarificationTimeOpen(row, today, semesters),
  );
  return over.map((row) => row.id);
}

/**
 * Removes the photo of every decided attendance whose clarification is
 * closed on `today`, a day on campus: a clarification sent after its
 * decision was decided, or, for a rejected photo, the time to send one
 * is over. A rejected photo stays while it may still be clarified.
 */
export async function removeClosedPhotos(
  db: Database,
  store: FileStore | null,
  today: string,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  const decided = ne(activityAttendances.status, "waiting");
  const closed = and(which, decided, CLARIFICATION_DECIDED_SINCE);
  await mark(db, PHOTOS, "clarification_closed", closed);
  const over = await rejectedPastClarification(db, today, which);
  if (over.length > 0) {
    const pastTime = inArray(activityAttendances.id, over);
    await mark(db, PHOTOS, "clarification_closed", pastTime);
  }
  await finish(db, store, PHOTOS, which);
}

/**
 * Removes the photo of every attendance that still waits at a schedule
 * removed with "Hapus jadwal": nobody can decide it any more.
 */
export async function removeWaitingPhotosOfRemovedSchedules(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  const ofRemoved = sql`exists (select 1 from ${activitySchedules} where ${activitySchedules.id} = ${activityAttendances.scheduleId} and ${activitySchedules.deletedAt} is not null)`;
  const waiting = eq(activityAttendances.status, "waiting");
  await mark(db, PHOTOS, "schedule_removed", and(which, waiting, ofRemoved));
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

/**
 * What the start of the app does, on the campus server and on the
 * previews: removes every Kegiatan karakter picture that is no longer
 * needed on the day of `now`, those decided before pictures were removed
 * at once among them, and finishes those a failed removal left marked.
 * Says in one line what was done. `store` is null while its settings are
 * empty: nothing is removed then.
 */
export async function removeDueActivityPictures(
  db: Database,
  store: FileStore | null,
  now: Date,
): Promise<string> {
  if (store === null) {
    return "The file storage settings are empty; no Kegiatan karakter picture is removed.";
  }
  await removeClosedPhotos(db, store, campusDay(now));
  await removeValidatedPhotos(db, store);
  await removeWaitingPhotosOfRemovedSchedules(db, store);
  await removeDecidedClarificationFiles(db, store);
  return "Kegiatan karakter pictures that are no longer needed are removed.";
}
