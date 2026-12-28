import { and, eq, inArray, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormViolations, dormViolationTypes } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import { absenceKey } from "./absence-key";
import {
  type FileType,
  fileIdBams,
  fileNims,
  readViolationFile,
  type ViolationFileRows,
  violationFileRows,
} from "./violation-file";
import {
  type ViolationFilePreview,
  violationPreviewOf,
} from "./violation-file-preview";
import { readResidentsByNim } from "./violation-residents";

export const NOT_ALLOWED_TO_UPLOAD = {
  ok: false,
  error:
    "Anda tidak berhak mengunggah berkas pelanggaran. Berkas pelanggaran diunggah oleh BAM - KI dan BAM - Kabid Sisfo.",
} as const;

/** The types of "Jenis pelanggaran" that are on, by Kode. */
async function readTypesByCode(db: Database): Promise<Map<string, FileType>> {
  const rows = await db
    .select({
      id: dormViolationTypes.id,
      code: dormViolationTypes.code,
      name: dormViolationTypes.name,
    })
    .from(dormViolationTypes)
    .where(eq(dormViolationTypes.active, true));
  return new Map(rows.map(({ code, ...type }) => [code, type]));
}

/**
 * Of the id_bam a file names, those a violation in force has already:
 * one not removed and not cancelled.
 */
async function readSavedIdBams(
  db: Database,
  idBams: string[],
): Promise<Set<string>> {
  if (idBams.length === 0) return new Set();
  const rows = await db
    .select({ bamId: dormViolations.bamId })
    .from(dormViolations)
    .where(
      and(
        inArray(dormViolations.bamId, idBams),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
      ),
    );
  const saved = new Set<string>();
  for (const { bamId } of rows) if (bamId !== null) saved.add(bamId);
  return saved;
}

/**
 * The absences of the students that a violation in force holds already,
 * recorded by the form or scheduled from "Usulan otomatis": one from no
 * file. Those of a file are told apart by their id_bam.
 */
async function readRecordedAbsences(
  db: Database,
  studentIds: string[],
): Promise<Set<string>> {
  if (studentIds.length === 0) return new Set();
  const rows = await db
    .select({
      studentId: dormViolations.studentId,
      typeId: dormViolations.typeId,
      day: dormViolations.day,
    })
    .from(dormViolations)
    .where(
      and(
        inArray(dormViolations.studentId, studentIds),
        isNull(dormViolations.uploadId),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
      ),
    );
  const recorded = new Set<string>();
  for (const { studentId, typeId, day } of rows) {
    if (typeId !== null) recorded.add(absenceKey(studentId, typeId, day));
  }
  return recorded;
}

/**
 * Reads a sent violation file from the start and decides, row by row,
 * ready or skipped, by the residents and the types of `now`, the
 * server's clock. Saves nothing, and keeps nothing of the file.
 */
export async function checkViolationFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date,
): Promise<Parsed<ViolationFileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const lines = readViolationFile(text.value);
  if (!lines.ok) return lines;
  const residents = await readResidentsByNim(
    db,
    fileNims(lines.value),
    campusDay(now),
  );
  const types = await readTypesByCode(db);
  const studentIds = [...residents.values()].map((resident) => resident.id);
  const facts = {
    residents,
    types,
    savedIdBams: await readSavedIdBams(db, fileIdBams(lines.value)),
    recordedAbsences: await readRecordedAbsences(db, studentIds),
    ownStudentId: actor.studentId,
    now,
  };
  return { ok: true, value: violationFileRows(lines.value, facts) };
}

/**
 * What a violation file would do if it were saved now, for BAM - KI and
 * BAM - Kabid Sisfo. Saves nothing.
 */
export async function previewViolationFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date = new Date(),
): Promise<Parsed<ViolationFilePreview>> {
  if (!may(actor.roles, "upload_dorm_violation_files")) {
    return NOT_ALLOWED_TO_UPLOAD;
  }
  const rows = await checkViolationFile(db, actor, file, now);
  if (!rows.ok) return rows;
  return { ok: true, value: violationPreviewOf(rows.value) };
}
