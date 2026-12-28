import { campusDay } from "@/academic-periods/campus-day";
import { isDay } from "@/db/is-day";
import { PREVIEW_ROWS, PREVIEW_SKIPPED, shortLine } from "@/files/csv-file";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import {
  FOLLOW_UP_FILE_COLUMNS,
  NOT_CARRIED_OUT,
} from "./follow-up-file-columns";
import {
  FOLLOW_UP_NAMES,
  HELD_PUNISHMENTS,
  type HeldPunishment,
} from "./follow-up-ids";
import { REPEATED_IN_FILE, type SkippedViolationRow } from "./violation-file";
import { ID_BAM_MAX_LENGTH } from "./violation-file-columns";
import type { Punishment } from "./violation-ids";

/*
 * The rules that read a weekly follow-up file of BAM vercel row by row,
 * apart from the database.
 */

const SHOWN_LENGTH = 20;

export const UNKNOWN_VIOLATION =
  "Pelanggaran ini belum ada di Medali. Unggah berkas pelanggarannya dulu.";
export const OTHER_STUDENT = "NIM bukan mahasiswa pelanggaran ini.";
export const OWN_FOLLOW_UP =
  "Tindak lanjut Anda sendiri diunggah oleh anggota BAM lain.";
export const UNKNOWN_HELD_FOLLOW_UP =
  "Tindak lanjut tidak dikenali. Tulis Binsik atau TKS.";
export const OTHER_FOLLOW_UP =
  "Tindak lanjut tidak sama dengan catatan pelanggaran ini.";
export const BAD_HELD_DAY =
  "Tanggal laksana tidak valid. Tulis YYYY-MM-DD, dari tanggal pelanggaran sampai hari ini.";
export const BAD_FOLLOW_UP_STATUS = `Status tidak valid. Tulis ${NOT_CARRIED_OUT}.`;
export const MARKED_BEFORE = "Sudah pernah ditandai.";
export const REDUCED_VIOLATION =
  "Pelanggaran ini sudah dikurangi Pengelola Asrama.";

export const CLEARED_VIOLATION =
  "Pelanggaran ini sudah diputihkan karena advokasinya diterima.";

/** One row of a follow-up file: the text under each column. */
interface FollowUpCells {
  idBam: string;
  nim: string;
  followUp: string;
  heldDay: string;
  status: string;
}

/** A filled row of a follow-up file. `row` is its number in the file, from 1. */
export interface FollowUpLine {
  row: number;
  cells: FollowUpCells;
}

/** What the server knows of a violation in force a file names by id_bam. */
export interface NamedViolation {
  id: string;
  studentId: string;
  nim: string;
  name: string;
  reason: string;
  day: string;
  punishment: Punishment;
  isReduced: boolean;
  isCleared: boolean;
  /** Whether a follow-up file marked it before, closed since or not. */
  isMarked: boolean;
}

/** What the rows are checked against. */
export interface FollowUpFacts {
  /** The violations in force the file names, by id_bam. */
  violations: ReadonlyMap<string, NamedViolation>;
  /** The student of the uploading account, or null. */
  ownStudentId: string | null;
  /** The server's clock. */
  now: Date;
}

/** A row that may be saved: one follow-up not carried out. */
export interface ReadyFollowUpRow {
  row: number;
  idBam: string;
  violationId: string;
  nim: string;
  name: string;
  /** Alasan pelanggaran and the day of the violation. */
  reason: string;
  day: string;
  followUp: HeldPunishment;
  /** The day the follow-up was held. */
  heldDay: string;
}

export interface FollowUpFileRows {
  ready: ReadyFollowUpRow[];
  skipped: SkippedViolationRow[];
}

/** What the screen shows of a checked follow-up file, before anything is saved. */
export interface FollowUpFilePreview {
  ready: number;
  firstRows: ReadyFollowUpRow[];
  skipped: number;
  firstSkipped: SkippedViolationRow[];
}

/** How a follow-up file is read: by its titles, or in the template's order. */
const FOLLOW_UP_FILE: TitledFile = {
  columns: FOLLOW_UP_FILE_COLUMNS,
  optional: [],
  startsRecord: () => false,
  noun: "tindak lanjut",
};

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function cellsOf(row: NumberedRow): FollowUpCells {
  const [idBam = "", nim = "", followUp = "", heldDay = "", status = ""] =
    row.cells;
  return { idBam, nim, followUp, heldDay, status };
}

/** Reads a follow-up file into its filled rows, as a violation file is read. */
export function readFollowUpFile(text: string): Parsed<FollowUpLine[]> {
  const rows = readTitledRows(text, FOLLOW_UP_FILE);
  if (!rows.ok) return rows;
  const lines = rows.value.map((row) => ({
    row: row.row,
    cells: cellsOf(row),
  }));
  return { ok: true, value: lines };
}

/** Each id_bam the rows name that could be saved, once. */
export function followUpIdBams(lines: readonly FollowUpLine[]): string[] {
  const idBams = lines.map((line) => line.cells.idBam);
  const possible = idBams.filter(
    (idBam) => idBam !== "" && idBam.length <= ID_BAM_MAX_LENGTH,
  );
  return [...new Set(possible)];
}

/** The follow-up a cell names, in capitals or not, or null. */
function followUpOf(sent: string): HeldPunishment | null {
  const name = sent.toLowerCase();
  const found = HELD_PUNISHMENTS.find(
    (held) => FOLLOW_UP_NAMES[held].toLowerCase() === name,
  );
  return found ?? null;
}

function isHeldDay(sent: string, violationDay: string, today: string) {
  return isDay(sent) && sent >= violationDay && sent <= today;
}

/** Why a violation takes no mark from this account or no more, or null. */
function violationFault(
  violation: NamedViolation,
  nim: string,
  ownStudentId: string | null,
): string | null {
  if (violation.nim !== nim) return OTHER_STUDENT;
  if (violation.studentId === ownStudentId) return OWN_FOLLOW_UP;
  if (violation.isReduced) return REDUCED_VIOLATION;
  if (violation.isCleared) return CLEARED_VIOLATION;
  if (violation.isMarked) return MARKED_BEFORE;
  return null;
}

/** Whether a row may be saved, and what it holds, or why it is skipped. */
function checkLine(
  { row, cells }: FollowUpLine,
  facts: FollowUpFacts,
  seen: ReadonlySet<string>,
): Parsed<ReadyFollowUpRow> {
  const violation = facts.violations.get(cells.idBam);
  if (violation === undefined) return refused(UNKNOWN_VIOLATION);
  if (seen.has(cells.idBam)) return refused(REPEATED_IN_FILE);
  const fault = violationFault(violation, cells.nim, facts.ownStudentId);
  if (fault !== null) return refused(fault);
  const followUp = followUpOf(cells.followUp);
  if (followUp === null) return refused(UNKNOWN_HELD_FOLLOW_UP);
  if (followUp !== violation.punishment) return refused(OTHER_FOLLOW_UP);
  if (!isHeldDay(cells.heldDay, violation.day, campusDay(facts.now))) {
    return refused(BAD_HELD_DAY);
  }
  if (cells.status.toLowerCase() !== NOT_CARRIED_OUT) {
    return refused(BAD_FOLLOW_UP_STATUS);
  }
  return {
    ok: true,
    value: {
      row,
      idBam: cells.idBam,
      violationId: violation.id,
      nim: violation.nim,
      name: violation.name,
      reason: violation.reason,
      day: violation.day,
      followUp,
      heldDay: cells.heldDay,
    },
  };
}

/**
 * Decides, row by row, ready or skipped and why. A violation marked
 * already, closed since or not, is skipped, so a file sent again saves
 * only what is new.
 */
export function followUpFileRows(
  lines: readonly FollowUpLine[],
  facts: FollowUpFacts,
): FollowUpFileRows {
  const ready: ReadyFollowUpRow[] = [];
  const skipped: SkippedViolationRow[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const checked = checkLine(line, facts, seen);
    seen.add(line.cells.idBam);
    if (checked.ok) {
      ready.push(checked.value);
    } else {
      const nim = shortLine(line.cells.nim, SHOWN_LENGTH);
      skipped.push({ row: line.row, nim, reason: checked.error });
    }
  }
  return { ready, skipped };
}

export function followUpPreviewOf(rows: FollowUpFileRows): FollowUpFilePreview {
  return {
    ready: rows.ready.length,
    firstRows: rows.ready.slice(0, PREVIEW_ROWS),
    skipped: rows.skipped.length,
    firstSkipped: rows.skipped.slice(0, PREVIEW_SKIPPED),
  };
}
