import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { dormViolations, students } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { CLEARING_FIELDS } from "./clear-violation";
import {
  type AppealedViolation,
  type ClearingFilePreview,
  type ClearingFileRows,
  clearingFileRows,
  clearingIdBams,
  clearingPreviewOf,
  readClearingFile,
} from "./clearing-file";
import { CLEAR_NOT_ALLOWED } from "./clearing-messages";

/**
 * The violations in force, neither removed nor cancelled, that have an
 * id_bam a file names, among the rows the account may clear. When the
 * file is saved they are held until the transaction ends, so nothing
 * changes them between the check and the save; always in one order, so
 * two saves never wait for each other.
 */
async function readAppealed(
  db: Database,
  actor: AccountForAccess,
  idBams: string[],
  isSaving: boolean,
): Promise<Map<string, AppealedViolation>> {
  const named = new Map<string, AppealedViolation>();
  if (idBams.length === 0) return named;
  const read = db
    .select({
      ...CLEARING_FIELDS,
      bamId: dormViolations.bamId,
      nim: students.nim,
      name: students.name,
      reason: dormViolations.reason,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(
      and(
        visibleTo(rowLimitForAction(actor, "clear_dorm_violations")),
        inArray(dormViolations.bamId, idBams),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
      ),
    )
    .orderBy(asc(dormViolations.id));
  const rows = await (isSaving
    ? read.for("update", { of: dormViolations })
    : read);
  for (const { bamId, ...violation } of rows) {
    if (bamId !== null) named.set(bamId, violation);
  }
  return named;
}

/**
 * Reads a sent file of accepted appeals from the start and decides, row
 * by row, ready or skipped, by the violations of `now`, the server's
 * clock. Saves nothing, and keeps nothing of the file.
 */
export async function checkClearingFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date,
  isSaving: boolean,
): Promise<Parsed<ClearingFileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readClearingFile(text.value);
  if (!lines.ok) return lines;
  const idBams = clearingIdBams(lines.value);
  const facts = {
    violations: await readAppealed(db, actor, idBams, isSaving),
    ownStudentId: actor.studentId,
    now,
  };
  return { ok: true, value: clearingFileRows(lines.value, facts) };
}

/**
 * What a file of accepted appeals would do if it were saved now, for
 * Pengelola Asrama, BAM - KI and BAM - Kabid Sisfo. Saves nothing.
 */
export async function previewClearingFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date = new Date(),
): Promise<Parsed<ClearingFilePreview>> {
  if (!may(actor.roles, "clear_dorm_violations")) return CLEAR_NOT_ALLOWED;
  const rows = await checkClearingFile(db, actor, file, now, false);
  if (!rows.ok) return rows;
  return { ok: true, value: clearingPreviewOf(rows.value) };
}
