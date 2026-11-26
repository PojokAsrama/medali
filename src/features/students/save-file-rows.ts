import type { Database } from "@/db/connect";
import { type AddedStudent, addStudents } from "./add-student";
import {
  addStudentBatch,
  type BatchFile,
  type NewBatch,
} from "./add-student-batch";
import { completeStudents } from "./complete-students";
import type { UpdateRow } from "./student-file";

export interface SavedRows {
  added: AddedStudent[];
  /** The NIMs of the registered students whose data was saved. */
  completed: string[];
}

/** The new students of a file, with the kept file or none. */
export interface FileBatch extends Omit<NewBatch, "file"> {
  file: BatchFile | null;
}

/**
 * Saves the rows of a file in one go, all or nothing: the updates of
 * registered students first, then the new students with their batch and
 * the kept file, or without one when no file is kept.
 */
export async function saveFileRows(
  db: Database,
  batch: FileBatch,
  updates: UpdateRow[],
): Promise<SavedRows> {
  return db.transaction(async (tx) => {
    const completed = await completeStudents(tx, updates, batch.inputBy);
    const { file } = batch;
    const added = file
      ? await addStudentBatch(tx, { ...batch, file })
      : await addStudents(tx, batch.students, batch.inputBy);
    return { added, completed };
  });
}
