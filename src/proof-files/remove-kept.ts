import { and, count, isNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import type { FileStore } from "@/files/file-store";
import { finishMarked } from "./finish-marked";
import { keepsFile, type ProofSource } from "./proof-sources";

/**
 * How many files of the rows `removable` names are still kept in the
 * storage, those marked by a press that stopped among them.
 */
export async function countKept(
  db: Database,
  source: ProofSource,
  removable: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ files: count() })
    .from(source.table)
    .where(and(removable, keepsFile(source)));
  return counted?.files ?? 0;
}

/**
 * Removes from the storage the files of the rows `removable` names,
 * while every row keeps its status and decision. Each file is first
 * marked, so it is never served again, and its place is cleared only
 * once it is gone: a removal that stops half way leaves marked files,
 * which the next press finishes. Gives back how many files went, or that
 * the storage stopped.
 */
export async function removeKept(
  db: Database,
  store: FileStore,
  source: ProofSource,
  removable: SQL | undefined,
  at: Date,
): Promise<number | "stopped"> {
  await db
    .update(source.table)
    .set({ fileRemovedAt: at })
    .where(and(removable, keepsFile(source), isNull(source.removedAt)));
  return finishMarked(db, store, source, removable);
}
