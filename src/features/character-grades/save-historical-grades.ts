import { campusDay } from "@/academic-periods/campus-day";
import { periodTitle } from "@/academic-periods/period-labels";
import { type AccountForAccess, may } from "@/auth/access";
import { uploadedGradeOf } from "@/character-grades/fixed-grades";
import { readGradeScheme } from "@/character-grades/grade-scheme";
import {
  CLOSED_ONCE_RULE,
  keepFixedGrades,
} from "@/character-grades/keep-closing";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { brokeUniqueRule } from "@/db/unique-violation";
import { sourceName } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { checkHistoricalFile } from "./historical-file-check";
import {
  ALREADY_CLOSED,
  heldUploadPeriod,
  NOT_ALLOWED_TO_UPLOAD,
  type PeriodClosing,
} from "./historical-period";

export const NOTHING_TO_SAVE = {
  ok: false,
  error:
    "Tidak ada baris yang bisa disimpan. Periksa berkas, lalu unggah lagi.",
} as const;

const KEY_NOT_VALID = {
  ok: false,
  error: "Berkas tidak dapat disimpan. Muat ulang halaman, lalu unggah lagi.",
} as const;

/** The key of a closing, which a second save under another key breaks. */
const CLOSING_KEY_RULE = "semester_closings_pkey";

/** What "Simpan (n) baris" says once the grades are kept. */
export function savedHistoricalMessage(title: string, kept: number): string {
  return `Nilai historis ${title} tersimpan: ${kept.toLocaleString("id-ID")} mahasiswa.`;
}

interface HistoricalSave {
  actorId: string;
  id: string;
  sentPeriodId: string;
  today: string;
}

/**
 * The answer to a period that is closed already: the same save sent
 * again by the same account is answered as its first. Any other is
 * refused.
 */
function answerClosed(
  closing: PeriodClosing,
  saving: HistoricalSave,
  title: string,
): Parsed<string> {
  const isSameSave =
    closing.id === saving.id && closing.closedBy === saving.actorId;
  if (!isSameSave) return ALREADY_CLOSED;
  return { ok: true, value: savedHistoricalMessage(title, closing.students) };
}

async function save(
  tx: Database,
  file: SentFile,
  saving: HistoricalSave,
): Promise<Parsed<string>> {
  // The period is held, so a closing or a second upload of it waits here
  // and then finds this one.
  const held = await heldUploadPeriod(tx, saving.sentPeriodId, saving.today);
  if (!held.ok) return held;
  const { period, closing } = held.value;
  const title = periodTitle(period);
  if (closing !== null) return answerClosed(closing, saving, title);
  const { scheme } = await readGradeScheme(tx);
  const rows = await checkHistoricalFile(tx, file, scheme);
  if (!rows.ok) return rows;
  const { ready } = rows.value;
  if (ready.length === 0) return NOTHING_TO_SAVE;
  const grades = ready.map((row) =>
    uploadedGradeOf(row.studentId, row.parts, row.grade),
  );
  const head = {
    id: saving.id,
    periodId: period.id,
    closedBy: saving.actorId,
    scheme,
    fileName: sourceName(file.name),
  };
  const counts = await keepFixedGrades(tx, head, grades);
  return { ok: true, value: savedHistoricalMessage(title, counts.students) };
}

/**
 * "Simpan (n) baris": keeps every ready row of a historical grade file as
 * the fixed grade of its student for a period that has ended and is not
 * closed, worked out by "Skema bobot" in force, and closes the period
 * with that scheme. The closing is its line in the change log: who, when,
 * the period, the file's name and the counts. The file is read and
 * checked again here: what the screen showed is not trusted. All of it
 * is kept or none of it. Refused for an account that may not close a
 * semester. `id` is the key the screen made for the file: a file sent
 * twice is kept once, and the second press is answered as the first.
 */
export async function saveHistoricalGrades(
  db: Database,
  actor: Pick<AccountForAccess, "id" | "roles">,
  id: string,
  sentPeriodId: string,
  file: SentFile,
  today: string = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "close_semesters")) return NOT_ALLOWED_TO_UPLOAD;
  if (!isUuid(id)) return KEY_NOT_VALID;
  const saving = { actorId: actor.id, id, sentPeriodId, today };
  try {
    return await db.transaction((tx) => save(tx, file, saving));
  } catch (error) {
    // The period is held while it is saved, so this is only for a save
    // that came in some other way: the database still keeps one closing
    // per period, and one per key.
    if (brokeUniqueRule(error, CLOSED_ONCE_RULE)) return ALREADY_CLOSED;
    if (brokeUniqueRule(error, CLOSING_KEY_RULE)) return ALREADY_CLOSED;
    throw error;
  }
}
