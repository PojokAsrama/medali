import { and, sql } from "drizzle-orm";
import { NOT_REMOVED } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import {
  checkGroupFile,
  type FileFacts,
  fileNims,
  type GroupFileRows,
  readGroupFile,
} from "./group-file";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

/**
 * Whether a student's NIM is one of these. They go as one list, since a
 * file may name more NIMs than PostgreSQL takes values in one statement.
 */
function oneOf(nims: string[]) {
  return sql`${students.nim} = any(${sql.param(nims)}::text[])`;
}

/** Of these NIMs, those of students in the data. A removed one is not. */
async function readKnownNims(
  db: Database,
  nims: string[],
): Promise<Set<string>> {
  if (nims.length === 0) return new Set();
  const rows = await db
    .select({ nim: students.nim })
    .from(students)
    .where(and(oneOf(nims), NOT_REMOVED));
  return new Set(rows.map((row) => row.nim));
}

async function readFileFacts(
  db: Database,
  cohortYear: number,
  nims: string[],
): Promise<FileFacts> {
  const waiting = await readWaitingStudents(db, EVERY_ROW, cohortYear);
  const knownNims = await readKnownNims(db, nims);
  // The draft is replaced whole, so only the groups in force keep a name.
  const takenNames = await readTakenNames(db, cohortYear, []);
  return { cohortYear, waiting, knownNims, takenNames };
}

/**
 * Reads a sent group file from the start and checks its rows against the
 * new students of the angkatan, read here and never taken from the
 * browser. Saves nothing, and keeps nothing of the file.
 */
export async function checkSentGroupFile(
  db: Database,
  cohortYear: number,
  file: SentFile,
): Promise<Parsed<GroupFileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readGroupFile(text.value);
  if (!lines.ok) return lines;
  const facts = await readFileFacts(db, cohortYear, fileNims(lines.value));
  return { ok: true, value: checkGroupFile(lines.value, facts) };
}
