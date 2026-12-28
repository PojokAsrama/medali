import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { isDay } from "@/db/is-day";
import type { DormId } from "@/dorms/dorms";
import { shortLine } from "@/files/csv-file";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import { absenceKey } from "./absence-key";
import { momentOf } from "./leave-time";
import {
  ID_BAM_MAX_LENGTH,
  VIOLATION_FILE_COLUMNS,
} from "./violation-file-columns";
import type { Punishment } from "./violation-ids";
import { NOT_FOR_YOURSELF } from "./violation-input";
import {
  TYPE_POINTS_MAX,
  TYPE_POINTS_MIN,
  type ViolationFollowUp,
} from "./violation-type-ids";

/*
 * The rules that read a violation file of BAM vercel row by row, apart
 * from the database.
 */

const SHOWN_LENGTH = 20;

export const BAD_ID_BAM = `id_bam kosong atau lebih dari ${ID_BAM_MAX_LENGTH} karakter.`;
export const UNKNOWN_NIM = "NIM tidak ada dalam data mahasiswa.";
export const NOT_RESIDENT = "Bukan penghuni asrama.";
export const UNKNOWN_CODE = "Kode jenis tidak dikenali.";
export const BAD_DAY =
  "Tanggal tidak valid. Tulis YYYY-MM-DD, paling lambat hari ini.";
export const BAD_ANNOUNCEMENT =
  "Waktu diumumkan tidak valid. Tulis YYYY-MM-DD HH:MM, tidak sebelum tanggal dan paling lambat 7 hari setelah hari ini.";
export const BAD_POINTS = `Poin tidak valid. Tulis bilangan bulat dari ${TYPE_POINTS_MIN} sampai ${TYPE_POINTS_MAX.toLocaleString("id-ID")}.`;
export const UNKNOWN_FOLLOW_UP =
  "Tindak lanjut tidak dikenali. Tulis Binsik, TKS, atau UPK.";
export const ALREADY_RECORDED =
  "Sudah tercatat di Medali dengan jenis yang sama pada hari itu.";
export const REPEATED_IN_FILE = "id_bam ini sudah ada di baris sebelumnya.";

/** Why a row whose id_bam is saved already, and not removed, is skipped. */
export function savedBeforeReason(idBam: string): string {
  return `Sudah pernah diunggah (${shortLine(idBam, SHOWN_LENGTH)}).`;
}

/** What Hukuman lainnya says for a violation followed up by UPK. */
export const UPK_PUNISHMENT = "Ditindaklanjuti UPK";

/** How many days after today an announcement may be, as on the form. */
const ANNOUNCEMENT_DAYS_AHEAD = 7;
const ANNOUNCED = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/;
const WHOLE_NUMBER = /^\d{1,4}$/;

/** The Hukuman each tindak_lanjut of the file gives. */
const PUNISHMENT_OF: Record<
  ViolationFollowUp,
  { punishment: Punishment; otherPunishment: string }
> = {
  binsik: { punishment: "direct_action", otherPunishment: "" },
  tks: { punishment: "tks", otherPunishment: "" },
  upk: { punishment: "other", otherPunishment: UPK_PUNISHMENT },
};

/** One row of a violation file: the text under each column. */
export interface ViolationCells {
  idBam: string;
  nim: string;
  code: string;
  day: string;
  announced: string;
  points: string;
  followUp: string;
}

/** A filled row of a violation file. `row` is its number in the file, from 1. */
export interface ViolationLine {
  row: number;
  cells: ViolationCells;
}

/** What the server knows of a student a file names by NIM. */
export interface FileResident {
  id: string;
  name: string;
  /** The dorm they live in on the day of saving, or null for none. */
  dorm: DormId | null;
}

/** A type of "Jenis pelanggaran" that is on, as a file names it by Kode. */
export interface FileType {
  id: string;
  name: string;
}

/** What the rows are checked against. */
export interface FileFacts {
  /** The students the file names, by NIM. */
  residents: ReadonlyMap<string, FileResident>;
  /** The types that are on, by Kode. */
  types: ReadonlyMap<string, FileType>;
  /** The id_bam of the file saved already on a violation not removed. */
  savedIdBams: ReadonlySet<string>;
  /** The absences recorded by the form or "Usulan otomatis", by `absenceKey`. */
  recordedAbsences: ReadonlySet<string>;
  /** The student of the uploading account, or null. */
  ownStudentId: string | null;
  /** The server's clock. */
  now: Date;
}

/** A row that may be saved: one violation of one resident. */
export interface ReadyViolationRow {
  row: number;
  idBam: string;
  studentId: string;
  nim: string;
  name: string;
  dorm: DormId;
  typeId: string;
  typeCode: string;
  /** Alasan pelanggaran: the name of the type. */
  reason: string;
  /** The points BAM gave it, whatever its type gives in Medali. */
  points: number;
  punishment: Punishment;
  otherPunishment: string;
  day: string;
  announcedAt: Date;
}

export interface SkippedViolationRow {
  row: number;
  /** The NIM as the file has it, cut short: it may be anything. */
  nim: string;
  reason: string;
}

export interface ViolationFileRows {
  ready: ReadyViolationRow[];
  skipped: SkippedViolationRow[];
}

/** How a violation file is read: by its titles, or in the template's order. */
const VIOLATION_FILE: TitledFile = {
  columns: VIOLATION_FILE_COLUMNS,
  optional: [],
  startsRecord: () => false,
  noun: "pelanggaran",
};

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function cellsOf(row: NumberedRow): ViolationCells {
  function cell(templatePlace: number): string {
    return row.cells[templatePlace] ?? "";
  }
  return {
    idBam: cell(0),
    nim: cell(1),
    code: cell(2),
    day: cell(3),
    announced: cell(4),
    points: cell(5),
    followUp: cell(6),
  };
}

/**
 * Reads a violation file into its filled rows. A first row that holds a
 * column title is followed, and must then name every column; without one
 * the columns are read in the order of the template.
 */
export function readViolationFile(text: string): Parsed<ViolationLine[]> {
  const rows = readTitledRows(text, VIOLATION_FILE);
  if (!rows.ok) return rows;
  const lines = rows.value.map((row) => ({
    row: row.row,
    cells: cellsOf(row),
  }));
  return { ok: true, value: lines };
}

function eachOnce(texts: string[]): string[] {
  return [...new Set(texts.filter((text) => text !== ""))];
}

/** Each NIM the rows name, once, to look the students up by. */
export function fileNims(lines: readonly ViolationLine[]): string[] {
  return eachOnce(lines.map((line) => line.cells.nim));
}

/**
 * Each id_bam the rows name, once, to look the saved ones up by. One too
 * long to be saved is left out.
 */
export function fileIdBams(lines: readonly ViolationLine[]): string[] {
  const idBams = lines.map((line) => line.cells.idBam);
  return eachOnce(idBams.filter((idBam) => idBam.length <= ID_BAM_MAX_LENGTH));
}

function dayOf(sent: string, today: string): string | null {
  if (!isDay(sent) || sent > today) return null;
  return sent;
}

/**
 * The announcement as campus time: not before the violation's day, and
 * at most 7 days after today. One in the past is taken as it is.
 */
function announcementOf(sent: string, day: string, today: string) {
  const match = ANNOUNCED.exec(sent);
  if (!match) return null;
  const [, announceDay = "", time = ""] = match;
  const at = momentOf(`${announceDay}T${time}`);
  if (at === null) return null;
  if (announceDay < day) return null;
  if (announceDay > daysAfter(today, ANNOUNCEMENT_DAYS_AHEAD)) return null;
  return at;
}

function residentOf(
  nim: string,
  facts: FileFacts,
): Parsed<FileResident & { dorm: DormId }> {
  const student = facts.residents.get(nim);
  if (!student) return refused(UNKNOWN_NIM);
  if (student.id === facts.ownStudentId) return refused(NOT_FOR_YOURSELF);
  if (student.dorm === null) return refused(NOT_RESIDENT);
  return { ok: true, value: { ...student, dorm: student.dorm } };
}

/** The points of a row: a whole number within the limits of a type, or null. */
function pointsOf(sent: string): number | null {
  if (!WHOLE_NUMBER.test(sent)) return null;
  const points = Number(sent);
  if (points < TYPE_POINTS_MIN || points > TYPE_POINTS_MAX) return null;
  return points;
}

function isFollowUp(text: string): text is ViolationFollowUp {
  return Object.hasOwn(PUNISHMENT_OF, text);
}

/** The Hukuman of a tindak_lanjut, in capitals or not, or null. */
function punishmentOf(sent: string) {
  const followUp = sent.toLowerCase();
  return isFollowUp(followUp) ? PUNISHMENT_OF[followUp] : null;
}

/** Whether a row may be saved, and what it holds, or why it is skipped. */
function checkLine(
  line: ViolationLine,
  facts: FileFacts,
  seen: ReadonlySet<string>,
): Parsed<ReadyViolationRow> {
  const { cells } = line;
  const { idBam } = cells;
  if (idBam === "" || idBam.length > ID_BAM_MAX_LENGTH) {
    return refused(BAD_ID_BAM);
  }
  if (facts.savedIdBams.has(idBam)) return refused(savedBeforeReason(idBam));
  if (seen.has(idBam)) return refused(REPEATED_IN_FILE);
  const student = residentOf(cells.nim, facts);
  if (!student.ok) return student;
  const type = facts.types.get(cells.code);
  if (type === undefined) return refused(UNKNOWN_CODE);
  const today = campusDay(facts.now);
  const day = dayOf(cells.day, today);
  if (day === null) return refused(BAD_DAY);
  const absence = absenceKey(student.value.id, type.id, day);
  if (facts.recordedAbsences.has(absence)) return refused(ALREADY_RECORDED);
  const announcedAt = announcementOf(cells.announced, day, today);
  if (announcedAt === null) return refused(BAD_ANNOUNCEMENT);
  const points = pointsOf(cells.points);
  if (points === null) return refused(BAD_POINTS);
  const punished = punishmentOf(cells.followUp);
  if (punished === null) return refused(UNKNOWN_FOLLOW_UP);
  return {
    ok: true,
    value: {
      row: line.row,
      idBam,
      studentId: student.value.id,
      nim: cells.nim,
      name: student.value.name,
      dorm: student.value.dorm,
      typeId: type.id,
      typeCode: cells.code,
      reason: type.name,
      points,
      ...punished,
      day,
      announcedAt,
    },
  };
}

/**
 * Decides, row by row, ready or skipped and why. A row whose id_bam is
 * saved already, or named by an earlier row of the file, is skipped, so
 * a file sent again, or a weekly file that holds a daily one, saves only
 * what is new.
 */
export function violationFileRows(
  lines: readonly ViolationLine[],
  facts: FileFacts,
): ViolationFileRows {
  const ready: ReadyViolationRow[] = [];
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
