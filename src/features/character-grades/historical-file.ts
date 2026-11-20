import {
  type CharacterGrade,
  gradeOf,
} from "@/character-grades/character-grade";
import type { UploadedParts } from "@/character-grades/fixed-grades";
import type { GradeScheme } from "@/character-grades/scheme-ids";
import { shortLine } from "@/files/csv-file";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
  TOO_MANY_CELLS,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import {
  HISTORICAL_FILE_COLUMNS,
  HISTORICAL_MAX_ROWS,
} from "./historical-file-columns";

export const UNKNOWN_NIM = "NIM tidak ada dalam data mahasiswa.";
export const PART_NOT_VALID =
  "Nilai harus angka 0–100, paling banyak 1 angka di belakang koma.";
export const SIKU_NOT_VALID = "SIKU harus bilangan bulat 0–100.";

/** A filled row of a historical grade file: its number in the file, from 1. */
export interface HistoricalLine {
  row: number;
  nim: string;
  /** The texts under kehadiran, pengasuhan, siku and skpm. */
  attendance: string;
  mentoring: string;
  siku: string;
  skpm: string;
  /** Whether it fills a cell beyond the file's columns. */
  overflows: boolean;
}

/** What the server knows of a student a file names by NIM. */
export interface HistoricalStudent {
  id: string;
  name: string;
}

/** A row that may be saved: the four parts of one student, with the grade they give. */
export interface ReadyHistoricalRow {
  row: number;
  studentId: string;
  nim: string;
  name: string;
  parts: UploadedParts;
  grade: CharacterGrade;
}

export interface SkippedHistoricalRow {
  row: number;
  /** The NIM as the file has it, cut short: it may be anything. */
  nim: string;
  reason: string;
}

export interface HistoricalFileRows {
  /** One row per student: their last row in the file, when that one is ready. */
  ready: ReadyHistoricalRow[];
  skipped: SkippedHistoricalRow[];
  /** How many ready rows were left out for a later row of the same NIM. */
  duplicates: number;
}

const SHOWN_NIM_LENGTH = 20;
const DIGITS = /^\d+$/;
/** 0 or a whole number without a leading zero, then at most one decimal after a comma or a dot. */
const ONE_DECIMAL_SCORE = /^(0|[1-9]\d{0,2})([.,]\d)?$/;
const WHOLE_SCORE = /^(0|[1-9]\d{0,2})$/;
const SCORE_MAX = 100;

/** How a historical grade file is read: by its titles, or in the template's order. */
const HISTORICAL_FILE: TitledFile = {
  columns: HISTORICAL_FILE_COLUMNS,
  optional: [],
  startsRecord: (firstCell) => DIGITS.test(firstCell),
  noun: "mahasiswa",
  maxRows: HISTORICAL_MAX_ROWS,
  // A period takes one file only, so a file cannot be split.
  overLimitAdvice:
    "Satu berkas memuat seluruh nilai satu periode, jadi kurangi baris yang tidak perlu, lalu unggah lagi.",
};

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function lineOf(row: NumberedRow): HistoricalLine {
  const [nim, attendance, mentoring, siku, skpm] = row.cells;
  return {
    row: row.row,
    nim: nim ?? "",
    attendance: attendance ?? "",
    mentoring: mentoring ?? "",
    siku: siku ?? "",
    skpm: skpm ?? "",
    overflows: row.overflows,
  };
}

/**
 * Reads a historical grade file into its filled rows. A first row that
 * holds a column title is followed, and must then name every column;
 * without one the columns are read in the order of the template.
 */
export function readHistoricalFile(text: string): Parsed<HistoricalLine[]> {
  const rows = readTitledRows(text, HISTORICAL_FILE);
  if (!rows.ok) return rows;
  return { ok: true, value: rows.value.map(lineOf) };
}

/** Each NIM the rows name, once, to look the students up by. */
export function historicalNims(lines: readonly HistoricalLine[]): string[] {
  const nims = lines.map((line) => line.nim).filter((nim) => nim !== "");
  return [...new Set(nims)];
}

/** A number from 0 to 100 that matches `form`, or null. */
function scoreOf(text: string, form: RegExp): number | null {
  if (!form.test(text)) return null;
  const score = Number(text.replace(",", "."));
  if (score > SCORE_MAX) return null;
  return score;
}

/** A part that may be empty: null when it is, refused when it is not a score. */
function optionalPart(text: string): Parsed<number | null> {
  if (text === "") return { ok: true, value: null };
  const score = scoreOf(text, ONE_DECIMAL_SCORE);
  if (score === null) return refused(PART_NOT_VALID);
  return { ok: true, value: score };
}

function partsOf(line: HistoricalLine): Parsed<UploadedParts> {
  const attendance = optionalPart(line.attendance);
  if (!attendance.ok) return attendance;
  const mentoring = optionalPart(line.mentoring);
  if (!mentoring.ok) return mentoring;
  const skpm = optionalPart(line.skpm);
  if (!skpm.ok) return skpm;
  const siku = scoreOf(line.siku, WHOLE_SCORE);
  if (siku === null) return refused(SIKU_NOT_VALID);
  return {
    ok: true,
    value: {
      attendance: attendance.value,
      mentoring: mentoring.value,
      siku,
      skpm: skpm.value,
    },
  };
}

/**
 * Whether a row may be saved, and what it holds, or why it is skipped.
 * Nilai akhir and Huruf follow the rule of the live grade list, without
 * the limit of a discipline penalty: the file's values are kept as given.
 */
function checkLine(
  line: HistoricalLine,
  known: ReadonlyMap<string, HistoricalStudent>,
  scheme: GradeScheme,
): Parsed<ReadyHistoricalRow> {
  if (line.overflows) return refused(TOO_MANY_CELLS);
  const student = known.get(line.nim);
  if (!student) return refused(UNKNOWN_NIM);
  const parts = partsOf(line);
  if (!parts.ok) return parts;
  return {
    ok: true,
    value: {
      row: line.row,
      studentId: student.id,
      nim: line.nim,
      name: student.name,
      parts: parts.value,
      grade: gradeOf(parts.value, scheme),
    },
  };
}

/**
 * Decides, row by row, ready or skipped and why. `known` holds the
 * students the file names, by NIM, of any status but removed. A student
 * in several rows gets the last one, even when that one is skipped; each
 * earlier ready row it replaces counts as a duplicate.
 */
export function historicalFileRows(
  lines: readonly HistoricalLine[],
  known: ReadonlyMap<string, HistoricalStudent>,
  scheme: GradeScheme,
): HistoricalFileRows {
  const byNim = new Map<string, ReadyHistoricalRow>();
  const skipped: SkippedHistoricalRow[] = [];
  let duplicates = 0;
  for (const line of lines) {
    const checked = checkLine(line, known, scheme);
    if (line.nim && byNim.has(line.nim)) duplicates++;
    if (checked.ok) {
      byNim.set(checked.value.nim, checked.value);
    } else {
      byNim.delete(line.nim);
      const nim = shortLine(line.nim, SHOWN_NIM_LENGTH);
      skipped.push({ row: line.row, nim, reason: checked.error });
    }
  }
  return { ready: [...byNim.values()], skipped, duplicates };
}
