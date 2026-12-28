import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import { NOT_REMOVED } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { dormFollowUpMarks, dormViolations, students } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import {
  type FollowUpFilePreview,
  type FollowUpFileRows,
  followUpFileRows,
  followUpIdBams,
  followUpPreviewOf,
  type NamedViolation,
  readFollowUpFile,
} from "./follow-up-file";
import { FOLLOW_UP_OF_VIOLATION } from "./violation-announcement";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

/**
 * The violations in force, neither removed nor cancelled, that have an
 * id_bam a file names. Those of a removed student are not known, as
 * nobody sees them.
 */
async function readNamedViolations(
  db: Database,
  idBams: string[],
): Promise<Map<string, NamedViolation>> {
  const named = new Map<string, NamedViolation>();
  if (idBams.length === 0) return named;
  const rows = await db
    .select({
      bamId: dormViolations.bamId,
      id: dormViolations.id,
      studentId: dormViolations.studentId,
      nim: students.nim,
      name: students.name,
      reason: dormViolations.reason,
      day: dormViolations.day,
      punishment: dormViolations.punishment,
      isReduced: sql<boolean>`${dormViolations.reducedAt} is not null`,
      isCleared: sql<boolean>`${dormViolations.clearedAt} is not null`,
      isMarked: sql<boolean>`${dormFollowUpMarks.id} is not null`,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .leftJoin(dormFollowUpMarks, FOLLOW_UP_OF_VIOLATION)
    .where(
      and(
        NOT_REMOVED,
        inArray(dormViolations.bamId, idBams),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
      ),
    );
  for (const { bamId, ...violation } of rows) {
    if (bamId !== null) named.set(bamId, violation);
  }
  return named;
}

/**
 * Reads a sent follow-up file from the start and decides, row by row,
 * ready or skipped, by the violations of `now`, the server's clock.
 * Saves nothing, and keeps nothing of the file.
 */
export async function checkFollowUpFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date,
): Promise<Parsed<FollowUpFileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readFollowUpFile(text.value);
  if (!lines.ok) return lines;
  const facts = {
    violations: await readNamedViolations(db, followUpIdBams(lines.value)),
    ownStudentId: actor.studentId,
    now,
  };
  return { ok: true, value: followUpFileRows(lines.value, facts) };
}

/**
 * What a follow-up file would do if it were saved now, for BAM - KI and
 * BAM - Kabid Sisfo. Saves nothing.
 */
export async function previewFollowUpFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date = new Date(),
): Promise<Parsed<FollowUpFilePreview>> {
  if (!may(actor.roles, "upload_dorm_violation_files")) {
    return NOT_ALLOWED_TO_UPLOAD;
  }
  const rows = await checkFollowUpFile(db, actor, file, now);
  if (!rows.ok) return rows;
  return { ok: true, value: followUpPreviewOf(rows.value) };
}
