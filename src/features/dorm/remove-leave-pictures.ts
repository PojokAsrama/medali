import { and, eq, inArray, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormLeaves } from "@/db/schema";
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
