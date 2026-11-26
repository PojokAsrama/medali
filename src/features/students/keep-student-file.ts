import type { Database } from "@/db/connect";
import { CSV_FILE_RULE, FAULT_MESSAGES, shortLine } from "@/files/csv-file";
import type { FileStore } from "@/files/file-store";
import { keepFile } from "@/files/keep-file";
import type { Parsed } from "@/parsed";
import type { BatchFile, NewBatch } from "./add-student-batch";
import { type SavedRows, saveFileRows } from "./save-file-rows";
import type { UpdateRow } from "./student-file";
import type { UploadedFile } from "./student-file-check";

const FOLDER = "student-files";
const FILE_NAME_MAX_LENGTH = 255;

export const FILE_NOT_KEPT = {
  ok: false,
  error: "Berkas tidak dapat disimpan. Coba lagi.",
} as const;

/**
 * Puts a student file in the file storage, checked once more on the way.
 * A storage that fails or cannot be reached is not an error to pass on:
 * the person is told to try again, and the cause is logged, which names
 * no person and no key.
 */
async function keepStudentFile(
  store: FileStore,
  file: UploadedFile,
): Promise<Parsed<BatchFile>> {
  try {
    const kept = await keepFile(store, FOLDER, file, CSV_FILE_RULE);
    if (!kept.ok) return { ok: false, error: FAULT_MESSAGES[kept.fault] };
    return {
      ok: true,
      value: {
        objectKey: kept.key,
        fileName: shortLine(file.name, FILE_NAME_MAX_LENGTH),
        byteSize: file.bytes.length,
        contentType: kept.contentType,
      },
    };
  } catch (error) {
    console.error("A student file was not kept.", error);
    return FILE_NOT_KEPT;
  }
}

/**
 * Removes a kept file that got no batch. When the storage fails here too
 * the save is not made to fail for it: the file stays, unreachable by
 * anyone, and the log says which one.
 */
async function dropStudentFile(
  store: FileStore,
  objectKey: string,
): Promise<void> {
  try {
    await store.remove(objectKey);
  } catch (error) {
    console.error(`The kept file ${objectKey} has no batch.`, error);
  }
}

/**
 * Keeps a student file and saves its rows, together or not at all: the
 * students it adds, and the updates of registered students. The file
 * goes to the file storage first, so a storage that cannot be reached
 * saves no row. Then a kept file always has its batch: when the save
 * fails, or finds no student to add, the file is removed again.
 */
export async function saveRowsWithFile(
  db: Database,
  store: FileStore,
  file: UploadedFile,
  batch: Omit<NewBatch, "file">,
  updates: UpdateRow[],
): Promise<Parsed<SavedRows>> {
  const kept = await keepStudentFile(store, file);
  if (!kept.ok) return kept;

  let saved: SavedRows = { added: [], completed: [] };
  try {
    saved = await saveFileRows(db, { ...batch, file: kept.value }, updates);
  } finally {
    if (saved.added.length === 0) {
      await dropStudentFile(store, kept.value.objectKey);
    }
  }
  return { ok: true, value: saved };
}
