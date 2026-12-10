import {
  and,
  getTableColumns,
  inArray,
  isNotNull,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Database } from "@/db/connect";
import type { FileStore } from "@/files/file-store";
import { keepsFile, type ProofSource } from "./proof-sources";

/** How many files are removed from the storage at once. */
const BATCH_SIZE = 50;

interface MarkedFile {
  id: string;
  keys: string[];
}

/** The marked files of one kind that still wait to leave the storage. */
async function readMarked(
  db: Database,
  source: ProofSource,
  only: SQL | undefined,
): Promise<MarkedFile[]> {
  const keys: SQL<string[]> =
    sql`json_build_array(${sql.join([...source.keys], sql`, `)})`;
  const rows = await db
    .select({ id: sql<string>`${source.id}`, keys })
    .from(source.table)
    .where(and(keepsFile(source), isNotNull(source.removedAt), only));
  return rows.map((row) => ({ id: row.id, keys: row.keys }));
}

/** Clears where the files of some rows were kept, once they are gone. */
async function clearPlaces(
  db: Database,
  source: ProofSource,
  ids: string[],
): Promise<void> {
  const columns = Object.entries(getTableColumns(source.table));
  const places = columns.filter(([, column]) => source.keys.includes(column));
  const cleared = Object.fromEntries(places.map(([name]) => [name, null]));
  await db.update(source.table).set(cleared).where(inArray(source.id, ids));
}

/**
 * Removes files from the storage. A storage that fails is not an error
 * to pass on: the files stay marked for the next press, and the cause is
 * logged, which names no person and no key.
 */
async function removeFromStorage(
  store: FileStore,
  keys: string[],
): Promise<boolean> {
  try {
    await Promise.all(keys.map((key) => store.remove(key)));
    return true;
  } catch (error) {
    console.error("Proof files were not all removed.", error);
    return false;
  }
}

/**
 * Removes the marked files of one kind from the storage, a few at a time,
 * and clears their places once they are gone. `only` narrows them to some
 * rows; without it every marked file of the kind goes. Gives back how
 * many went, or that the storage stopped.
 */
export async function finishMarked(
  db: Database,
  store: FileStore,
  source: ProofSource,
  only?: SQL,
): Promise<number | "stopped"> {
  const marked = await readMarked(db, source, only);
  for (let start = 0; start < marked.length; start += BATCH_SIZE) {
    const batch = marked.slice(start, start + BATCH_SIZE);
    const keys = batch.flatMap((file) => file.keys);
    if (!(await removeFromStorage(store, keys))) return "stopped";
    const ids = batch.map((file) => file.id);
    await clearPlaces(db, source, ids);
  }
  return marked.length;
}
