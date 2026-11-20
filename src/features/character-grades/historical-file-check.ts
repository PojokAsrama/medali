import { and, inArray } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { type AccountForAccess, may } from "@/auth/access";
import { NOT_REMOVED } from "@/auth/visible-students";
import { readGradeScheme } from "@/character-grades/grade-scheme";
import type { GradeScheme } from "@/character-grades/scheme-ids";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import {
  type HistoricalFileRows,
  type HistoricalStudent,
  historicalFileRows,
  historicalNims,
  readHistoricalFile,
} from "./historical-file";
import {
  type HistoricalFilePreview,
  historicalPreviewOf,
} from "./historical-file-preview";
import {
  ALREADY_CLOSED,
  heldUploadPeriod,
  NOT_ALLOWED_TO_UPLOAD,
} from "./historical-period";

/**
 * The students a file names, by NIM, of any status, in one read for the
 * whole file. A removed student is left out: the file names nobody it
 * knows.
 */
async function readFileStudents(
  db: Database,
  nims: string[],
): Promise<Map<string, HistoricalStudent>> {
  const known = new Map<string, HistoricalStudent>();
  if (nims.length === 0) return known;
  const rows = await db
    .select({ id: students.id, nim: students.nim, name: students.name })
    .from(students)
    .where(and(inArray(students.nim, nims), NOT_REMOVED));
  for (const { nim, ...student } of rows) known.set(nim, student);
  return known;
}

/**
 * Reads a sent historical grade file from the start and decides, row by
 * row, ready or skipped, with Nilai akhir and Huruf by `scheme`. Saves
 * nothing, and keeps nothing of the file.
 */
export async function checkHistoricalFile(
  db: Database,
  file: SentFile,
  scheme: GradeScheme,
): Promise<Parsed<HistoricalFileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readHistoricalFile(text.value);
  if (!lines.ok) return lines;
  const known = await readFileStudents(db, historicalNims(lines.value));
  return {
    ok: true,
    value: historicalFileRows(lines.value, known, scheme),
  };
}

/**
 * What a file would do if it were saved now for a period that has ended
 * and is not closed, by "Skema bobot" in force, for an account that may
 * close a semester. Saves nothing.
 */
export async function previewHistoricalFile(
  db: Database,
  actor: Pick<AccountForAccess, "id" | "roles">,
  sentPeriodId: string,
  file: SentFile,
  today: string = campusDay(),
): Promise<Parsed<HistoricalFilePreview>> {
  if (!may(actor.roles, "close_semesters")) return NOT_ALLOWED_TO_UPLOAD;
  const period = await heldUploadPeriod(db, sentPeriodId, today);
  if (!period.ok) return period;
  if (period.value.closing !== null) return ALREADY_CLOSED;
  const { scheme } = await readGradeScheme(db);
  const rows = await checkHistoricalFile(db, file, scheme);
  if (!rows.ok) return rows;
  return { ok: true, value: historicalPreviewOf(rows.value) };
}
