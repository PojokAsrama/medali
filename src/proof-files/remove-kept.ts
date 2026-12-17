import { and, count, isNotNull, isNull, or, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import type { FileStore } from "@/files/file-store";
import { finishMarked } from "./finish-marked";
import { noCounts } from "./proof-kinds";
import { keepsFile, type ProofSource } from "./proof-sources";
import { writeRemovalLine } from "./removal-log";

/**
 * How many files of the rows `removable` names are still kept in the
 * storage, with every file marked by a press that stopped, whatever its
 * row became since.
 */
export async function countKept(
  db: Database,
  source: ProofSource,
  removable: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ files: count() })
    .from(source.table)
    .where(and(or(removable, isNotNull(source.removedAt)), keepsFile(source)));
  return counted?.files ?? 0;
}

/** Who removes files, and when. */
export interface Removal {
  by: string;
  at: Date;
}

/**
 * Marks the files of the rows `removable` and `scope` name that are still kept and
 * not marked yet, so none of them is served again, with one line in the
 * log of removals when any was marked. A file marked by an earlier press
 * that stopped is in that press's line already.
 */
async function markKept(
  db: Database,
  source: ProofSource,
  removable: SQL | undefined,
  scope: SQL | undefined,
  { by, at }: Removal,
): Promise<void> {
  await db.transaction(async (tx) => {
    const marked = await tx
      .update(source.table)
      .set({ fileRemovedAt: at })
      .where(and(removable, scope, keepsFile(source), isNull(source.removedAt)))
      .returning({ id: source.id });
    if (marked.length === 0) return;
    const counts = { ...noCounts(), [source.kind]: marked.length };
    await writeRemovalLine(tx, { by, at, keepDays: null, counts });
  });
}

/**
 * Removes from the storage the files of the rows `removable` names,
 * within `scope`, such as one card, or every row when it is undefined,
 * while every row keeps its status and decision. Each file is first
 * marked, so it is never served again, and its place is cleared only
 * once it is gone: a removal that stops half way leaves marked files,
 * which the next press finishes within its scope, whatever their rows
 * became since. Gives back how many files went, or that the storage
 * stopped.
 */
export async function removeKept(
  db: Database,
  store: FileStore,
  source: ProofSource,
  removable: SQL | undefined,
  scope: SQL | undefined,
  removal: Removal,
): Promise<number | "stopped"> {
  await markKept(db, source, removable, scope, removal);
  return finishMarked(db, store, source, scope);
}
