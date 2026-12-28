import { enteredOn } from "@/academic-periods/entered-semester";
import { may } from "@/auth/access";
import { refusedWhenEmailInUse } from "@/auth/account-email";
import type { Database } from "@/db/connect";
import { sourceName } from "@/files/csv-file";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { type FilePreview, previewOf } from "./file-preview";
import { type Actor, NOT_ALLOWED } from "./input-student";
import { saveRowsWithFile } from "./keep-student-file";
import { uploadSource } from "./labels";
import { saveFileRows } from "./save-file-rows";
import { skipChangedSince, skipRegistered } from "./student-file";
import { checkStudentFile, type UploadedFile } from "./student-file-check";
import type { InputContext } from "./student-input";

const NOTHING_TO_SAVE = {
  ok: false,
  error:
    "Tidak ada baris yang bisa disimpan. Periksa berkas, lalu unggah lagi.",
} as const;

/**
 * Said when an address was free at the check and taken at the save. The
 * whole file is then left unsaved; read again, it skips that row.
 */
const EMAIL_TAKEN_SINCE =
  "Sebuah email di berkas baru saja dipakai akun lain, sehingga tidak ada baris yang disimpan. Unggah berkas lagi.";

export interface SavedFile {
  /** How many students were added. */
  saved: number;
  /** How many registered students had their data saved. */
  updated: number;
  /** How many of the updated students have a new status. */
  statusChanged: number;
  /** The file as it was at the save, for the rows that were skipped. */
  preview: FilePreview;
}

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

/** The part of the message on new statuses, said only when there are some. */
function statusChangedWords(statusChanged: number): string {
  if (statusChanged === 0) return "";
  return `, ${shown(statusChanged)} di antaranya berubah status`;
}

/** What the screen says after a file is saved. */
export function savedMessage(fileName: string, result: SavedFile): string {
  const rows = shown(result.saved + result.updated);
  const changed = statusChangedWords(result.statusChanged);
  const saved = `${rows} baris dari ${sourceName(fileName)} tersimpan: ${shown(result.saved)} mahasiswa ditambahkan, ${shown(result.updated)} diperbarui${changed}.`;
  const { broken, registered, unchanged } = result.preview;
  const skipped = broken + registered + unchanged;
  if (skipped === 0) return saved;
  return `${saved} ${shown(skipped)} baris dilewati.`;
}

/**
 * Saves the ready rows of a sent file as students, each with an account,
 * as the form does, and keeps the file with them. The rows of registered
 * students are saved over their data, all in the same go. The file is
 * read and checked here from the start: what the screen showed before is
 * not trusted.
 *
 * A file that adds no student is not kept. `store` is null where file
 * keeping is off: the rows are saved all the same, without a file.
 */
export async function saveStudentFile(
  db: Database,
  store: FileStore | null,
  actor: Actor,
  file: UploadedFile,
  context: InputContext,
): Promise<Parsed<SavedFile>> {
  if (!may(actor.roles, "input_new_students")) return NOT_ALLOWED;
  const rows = await checkStudentFile(db, file, context);
  if (!rows.ok) return rows;
  const { ready, updated } = rows.value;
  if (ready.length === 0 && updated.length === 0) return NOTHING_TO_SAVE;

  const input = {
    inputAt: new Date(),
    inputBy: actor.id,
    inputSource: uploadSource(sourceName(file.name)),
  };
  const students = ready.map(({ student }) => ({
    ...student,
    ...enteredOn(student, null, context.today),
    ...input,
  }));
  const batch = { inputAt: input.inputAt, inputBy: actor.id, students };
  const saving = await refusedWhenEmailInUse(
    async () =>
      store && ready.length > 0
        ? saveRowsWithFile(db, store, file, batch, updated)
        : {
            ok: true,
            value: await saveFileRows(db, { ...batch, file: null }, updated),
          },
    EMAIL_TAKEN_SINCE,
  );
  if (!saving.ok) return saving;
  const { added, completed } = saving.value;
  // With rows to update, the skipped ones are shown with why instead.
  if (added.length === 0 && updated.length === 0) return NOTHING_TO_SAVE;

  // A NIM taken between the check and the save was left out by the
  // database, and a student changed meanwhile was left as they are.
  const saved = new Set(added.map((student) => student.nim));
  const nims = ready.map((row) => row.student.nim);
  const takenSince = new Set(nims.filter((nim) => !saved.has(nim)));
  const result = skipChangedSince(
    skipRegistered(rows.value, takenSince),
    new Set(completed),
  );
  return {
    ok: true,
    value: {
      saved: added.length,
      updated: completed.length,
      statusChanged: result.updated.filter(
        ({ update }) => update.fields.status !== undefined,
      ).length,
      preview: previewOf(result, context.programs),
    },
  };
}
