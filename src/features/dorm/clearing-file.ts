import { PREVIEW_ROWS, PREVIEW_SKIPPED, shortLine } from "@/files/csv-file";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import { CLEARING_FILE_COLUMNS } from "./clearing-file-columns";
import {
  type ClearedViolation,
  type ClearingStanding,
  clearingStanding,
} from "./clearing-rules";
import { isOwnRecord } from "./own-record";
import {
  campusMomentOf,
  REPEATED_IN_FILE,
  type SkippedViolationRow,
} from "./violation-file";
import { ID_BAM_MAX_LENGTH } from "./violation-file-columns";
import { shownHour } from "./violation-words";

/*
 * The rules that read a file of accepted appeals of BAM vercel row by
 * row, apart from the database.
 */

const SHOWN_LENGTH = 20;

export const NOT_IN_MEDALI =
  "Pelanggaran ini belum ada di Medali. Unggah berkas pelanggarannya dulu bila memang perlu.";
export const OWN_CLEARING =
  "Pelanggaran Anda sendiri diputihkan oleh petugas lain.";
export const BAD_ACCEPTED_AT =
  "Waktu diterima tidak valid. Tulis YYYY-MM-DD HH:MM, dari waktu diumumkan sampai sekarang.";
export const CLEARED_BEFORE = "Sudah pernah diputihkan.";
export const REDUCED_BEFORE = "Sudah dikurangi Pengelola Asrama.";
export const NOT_YET_ANNOUNCED = "Pelanggaran ini belum diumumkan.";

const REFUSALS: Record<Exclude<ClearingStanding, "clearable">, string> = {
  cleared: CLEARED_BEFORE,
  reduced: REDUCED_BEFORE,
  not_from_file: NOT_IN_MEDALI,
  not_announced: NOT_YET_ANNOUNCED,
};

/** A filled row of the file. `row` is its number in the file, from 1. */
export interface ClearingLine {
  row: number;
  idBam: string;
  acceptedAt: string;
}

/** What the server knows of a violation in force a file names by id_bam. */
export interface AppealedViolation extends ClearedViolation {
  id: string;
  studentId: string;
  nim: string;
  name: string;
  reason: string;
  day: string;
}

/** What the rows are checked against. */
export interface ClearingFacts {
  /** The violations in force the file names, by id_bam. */
  violations: ReadonlyMap<string, AppealedViolation>;
  /** The student of the uploading account, or null. */
  ownStudentId: string | null;
  /** The server's clock. */
  now: Date;
}

/** A row that may be saved: one violation to clear. */
export interface ReadyClearingRow {
  row: number;
  idBam: string;
  violationId: string;
  nim: string;
  name: string;
  /** Alasan pelanggaran and the day of the violation. */
  reason: string;
  day: string;
  acceptedAt: Date;
}

export interface ClearingFileRows {
  ready: ReadyClearingRow[];
  skipped: SkippedViolationRow[];
}

/** What the screen shows of a checked file, before anything is saved. */
export interface ClearingFilePreview {
  ready: number;
  firstRows: ReadyClearingRow[];
  skipped: number;
  firstSkipped: SkippedViolationRow[];
}

/** How the file is read: by its titles, or in the template's order. */
const CLEARING_FILE: TitledFile = {
  columns: CLEARING_FILE_COLUMNS,
  optional: [],
  startsRecord: () => false,
  noun: "advokasi diterima",
};

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function lineOf(row: NumberedRow): ClearingLine {
  const [idBam = "", acceptedAt = ""] = row.cells;
  return { row: row.row, idBam, acceptedAt };
}

/** Reads a file of accepted appeals into its filled rows, as a violation file is read. */
export function readClearingFile(text: string): Parsed<ClearingLine[]> {
  const rows = readTitledRows(text, CLEARING_FILE);
  if (!rows.ok) return rows;
  return { ok: true, value: rows.value.map(lineOf) };
}

/** Each id_bam the rows name that could be saved, once. */
export function clearingIdBams(lines: readonly ClearingLine[]): string[] {
  const idBams = lines.map((line) => line.idBam);
  const possible = idBams.filter(
    (idBam) => idBam !== "" && idBam.length <= ID_BAM_MAX_LENGTH,
  );
  return [...new Set(possible)];
}

/** Whether a row may be saved, and what it holds, or why it is skipped. */
function checkLine(
  { row, idBam, acceptedAt }: ClearingLine,
  facts: ClearingFacts,
  seen: ReadonlySet<string>,
): Parsed<ReadyClearingRow> {
  const violation = facts.violations.get(idBam);
  if (violation === undefined) return refused(NOT_IN_MEDALI);
  if (seen.has(idBam)) return refused(REPEATED_IN_FILE);
  if (isOwnRecord(facts.ownStudentId, violation.studentId)) {
    return refused(OWN_CLEARING);
  }
  const standing = clearingStanding(violation, facts.now);
  if (standing !== "clearable") return refused(REFUSALS[standing]);
  const accepted = campusMomentOf(acceptedAt);
  if (accepted === null) return refused(BAD_ACCEPTED_AT);
  if (accepted < violation.announcedAt || accepted > facts.now) {
    return refused(BAD_ACCEPTED_AT);
  }
  return {
    ok: true,
    value: {
      row,
      idBam,
      violationId: violation.id,
      nim: violation.nim,
      name: violation.name,
      reason: violation.reason,
      day: violation.day,
      acceptedAt: accepted,
    },
  };
}

/**
 * Decides, row by row, ready or skipped and why. A violation cleared
 * already is skipped, so a file sent again saves only what is new. The
 * file has no NIM, so a skipped row is named by its id_bam.
 */
export function clearingFileRows(
  lines: readonly ClearingLine[],
  facts: ClearingFacts,
): ClearingFileRows {
  const ready: ReadyClearingRow[] = [];
  const skipped: SkippedViolationRow[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const checked = checkLine(line, facts, seen);
    seen.add(line.idBam);
    if (checked.ok) {
      ready.push(checked.value);
    } else {
      const nim = shortLine(line.idBam, SHOWN_LENGTH);
      skipped.push({ row: line.row, nim, reason: checked.error });
    }
  }
  return { ready, skipped };
}

export function clearingPreviewOf(rows: ClearingFileRows): ClearingFilePreview {
  return {
    ready: rows.ready.length,
    firstRows: rows.ready.slice(0, PREVIEW_ROWS),
    skipped: rows.skipped.length,
    firstSkipped: rows.skipped.slice(0, PREVIEW_SKIPPED),
  };
}

/** The Alasan a violation cleared by a file keeps: never the appeal itself. */
export function acceptedReason(acceptedAt: Date): string {
  return `Advokasi diterima di BAM pada ${shownHour(acceptedAt)}.`;
}
