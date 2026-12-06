import {
  and,
  eq,
  exists,
  inArray,
  isNotNull,
  isNull,
  lte,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormDepartureReports,
  dormLeaves,
  dormReturnReports,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FileStore } from "@/files/file-store";
import type { LeaveStatus } from "./leave-ids";

/** The statuses of leave that no longer needs its picture. */
const DECIDED_STATUSES: LeaveStatus[] = [
  "approved",
  "completed",
  "rejected",
  "cancelled",
];

/**
 * Removes files from the storage. A storage that fails is not an error
 * to pass on: the files stay marked for the next start of the app, and
 * the cause is logged, which names no person and no key.
 */
async function removedFromStorage(
  store: FileStore,
  keys: string[],
): Promise<boolean> {
  try {
    await Promise.all(keys.map((key) => store.remove(key)));
    return true;
  } catch (error) {
    console.error("Leave pictures were not all removed.", error);
    return false;
  }
}

/** Marks the pictures of decided leave among `which`, so none is served again. */
async function markAttachments(db: Database, which: SQL | undefined) {
  await db
    .update(dormLeaves)
    .set({ fileRemovedAt: WRITTEN_NOW })
    .where(
      and(
        which,
        inArray(dormLeaves.status, DECIDED_STATUSES),
        isNotNull(dormLeaves.fileKey),
        isNull(dormLeaves.fileRemovedAt),
      ),
    );
}

/**
 * Removes the marked pictures among `which` from the storage, and clears
 * where each was kept once it is gone. Stops at the first that fails.
 */
async function finishAttachments(
  db: Database,
  store: FileStore,
  which: SQL | undefined,
): Promise<void> {
  const marked = await db
    .select({ id: dormLeaves.id, fileKey: dormLeaves.fileKey })
    .from(dormLeaves)
    .where(
      and(
        which,
        isNotNull(dormLeaves.fileRemovedAt),
        isNotNull(dormLeaves.fileKey),
      ),
    );
  for (const { id, fileKey } of marked) {
    if (fileKey === null) continue;
    if (!(await removedFromStorage(store, [fileKey]))) return;
    await db
      .update(dormLeaves)
      .set({ fileKey: null })
      .where(eq(dormLeaves.id, id));
  }
}

/**
 * Removes the picture of "Lampiran data dukung" of every leave among
 * `which`, or of all leave when it is not given, that was approved,
 * rejected or cancelled. The leave keeps its row, with when the picture
 * was removed. Each picture is first marked, so it is never served
 * again, and its place is cleared only once it is gone: a storage that
 * fails leaves it marked, which the next start of the app finishes.
 * Nothing is done where file keeping is off.
 */
export async function removeLeaveAttachments(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  await markAttachments(db, which);
  await finishAttachments(db, store, which);
}

/** Whether a leave still names a photo of leaving or of a return. */
function keepsPhotos(db: Database): SQL {
  const departure = db
    .select({ id: dormDepartureReports.id })
    .from(dormDepartureReports)
    .where(
      and(
        eq(dormDepartureReports.leaveId, dormLeaves.id),
        isNotNull(dormDepartureReports.photoKey),
      ),
    );
  const returned = db
    .select({ id: dormReturnReports.id })
    .from(dormReturnReports)
    .where(
      and(
        eq(dormReturnReports.leaveId, dormLeaves.id),
        isNotNull(dormReturnReports.photoKey),
      ),
    );
  return sql`(${exists(departure)} or ${exists(returned)})`;
}

/**
 * Marks the photos of leave among `which` that is Selesai and was back
 * on time, by the same rule as "Tepat waktu", so none is served again.
 */
async function markPhotos(db: Database, which: SQL | undefined) {
  await db
    .update(dormLeaves)
    .set({ photosRemovedAt: WRITTEN_NOW })
    .where(
      and(
        which,
        eq(dormLeaves.status, "completed"),
        lte(dormLeaves.returnedAt, dormLeaves.endsAt),
        isNull(dormLeaves.photosRemovedAt),
        keepsPhotos(db),
      ),
    );
}

/** The photos of leaving and of the returns of a leave that are still named. */
async function photoKeysOf(db: Database, leaveId: string): Promise<string[]> {
  const departures = await db
    .select({ key: dormDepartureReports.photoKey })
    .from(dormDepartureReports)
    .where(eq(dormDepartureReports.leaveId, leaveId));
  const returns = await db
    .select({ key: dormReturnReports.photoKey })
    .from(dormReturnReports)
    .where(eq(dormReturnReports.leaveId, leaveId));
  const keys: string[] = [];
  for (const { key } of [...departures, ...returns]) {
    if (key !== null) keys.push(key);
  }
  return keys;
}

async function clearPhotoKeys(db: Database, leaveId: string): Promise<void> {
  await db
    .update(dormDepartureReports)
    .set({ photoKey: null })
    .where(eq(dormDepartureReports.leaveId, leaveId));
  await db
    .update(dormReturnReports)
    .set({ photoKey: null })
    .where(eq(dormReturnReports.leaveId, leaveId));
}

/**
 * Removes the photos of the marked leave among `which` from the storage,
 * and clears where each was kept once they are gone. Stops at the first
 * leave whose photos fail.
 */
async function finishPhotos(
  db: Database,
  store: FileStore,
  which: SQL | undefined,
): Promise<void> {
  const marked = await db
    .select({ id: dormLeaves.id })
    .from(dormLeaves)
    .where(and(which, isNotNull(dormLeaves.photosRemovedAt), keepsPhotos(db)));
  for (const { id } of marked) {
    const keys = await photoKeysOf(db, id);
    if (!(await removedFromStorage(store, keys))) return;
    await clearPhotoKeys(db, id);
  }
}

/**
 * Removes the "Keluar" and "Masuk" photos, with those of earlier
 * rejected reports of a return, of every leave among `which`, or of all
 * leave when it is not given, that is Selesai and was back on time. A
 * late return keeps its photos. The leave and its reports keep their
 * rows and times, with when the photos were removed. As with the
 * pictures of requests, each is marked first, and a storage that fails
 * leaves it marked for the next start of the app. Nothing is done where
 * file keeping is off.
 */
export async function removeLeavePhotos(
  db: Database,
  store: FileStore | null,
  which?: SQL,
): Promise<void> {
  if (store === null) return;
  await markPhotos(db, which);
  await finishPhotos(db, store, which);
}

/**
 * What the start of the app does, on the campus server and on the
 * previews: removes the pictures of every leave that no longer needs
 * them, those decided or back before pictures were removed at once
 * among them, and finishes those a failed removal left marked. Says in
 * one line what was done. `store` is null while its settings are empty:
 * nothing is removed then.
 */
export async function removeDueLeavePictures(
  db: Database,
  store: FileStore | null,
): Promise<string> {
  if (store === null) {
    return "The file storage settings are empty; no leave picture is removed.";
  }
  await removeLeaveAttachments(db, store);
  await removeLeavePhotos(db, store);
  return "Leave pictures that are no longer needed are removed.";
}
