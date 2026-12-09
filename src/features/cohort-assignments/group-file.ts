import { stageName } from "@/academic-periods/stages";
import { PREVIEW_SKIPPED, shortLine } from "@/files/csv-file";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import type { AssignmentStatus } from "./assignment-steps";
import type { PlacedStudent } from "./draft-students";
import { NAME_TAKEN, nameKey, nameProblem } from "./group-name";

export const UNKNOWN_NIM = "NIM tidak ada dalam data mahasiswa.";
export const REPEATED_NIM = "NIM muncul lebih dari sekali dalam berkas.";
export const MIXED_GROUP = "Kelompok berisi prodi/angkatan/jalur berbeda.";

/** What a file that keeps no group is told, on the screen and by "Simpan". */
export const NO_GROUP_IN_FILE =
  "Tidak ada kelompok yang bisa disimpan dari berkas ini. Perbaiki baris yang dilewati, lalu unggah lagi.";

const REPLACE_DRAFT =
  "Ganti draf dengan isi berkas ini? Susunan dan pengasuh pada draf akan diganti.";
const REPLACE_SUBMITTED =
  "Ganti draf dengan isi berkas ini? Draf yang sudah diajukan ke Kepala UPK kembali menjadi draf, dan susunan serta pengasuhnya diganti.";

/**
 * What "Simpan" asks before a file replaces what the Tahapan holds, or
 * null for a Tahapan without a penetapan, where nothing is replaced.
 */
export function askBeforeReplacing(
  status: AssignmentStatus | null,
): string | null {
  if (status === null) return null;
  return status === "submitted" ? REPLACE_SUBMITTED : REPLACE_DRAFT;
}

/** Why a known student who does not wait for a group of the Tahapan is skipped. */
export function notWaitingStudent(stage: number): string {
  return `Bukan mahasiswa aktif tahap ${stageName(stage)} yang belum punya kelompok.`;
}

/** The columns of a group file, in the order of the template. */
export const GROUP_FILE_COLUMNS = [
  { title: "nim", others: [] },
  { title: "nama kelompok", others: ["nama_kelompok", "kelompok"] },
] as const;

export const GROUP_TEMPLATE_FILE_NAME = "templat-kelompok-pengasuhan.csv";

/** Made-up rows that show how the file is filled. */
const TEMPLATE_ROWS = [
  ["4121260001", "Kelompok 1"],
  ["4121260002", "Kelompok 1"],
  ["4121260003", "Kelompok 2"],
];

export function groupTemplateCsv(): string {
  const lines = [["NIM", "Nama Kelompok"], ...TEMPLATE_ROWS];
  return `${lines.map((cells) => cells.join(",")).join("\n")}\n`;
}

const DIGITS = /^\d+$/;
const SHOWN_NIM_LENGTH = 20;

const GROUP_FILE: TitledFile = {
  columns: GROUP_FILE_COLUMNS,
  optional: [],
  startsRecord: (firstCell) => DIGITS.test(firstCell),
  noun: "mahasiswa",
  // One file forms the whole draft, so only its size of 1 MB limits it.
  maxRows: Number.POSITIVE_INFINITY,
};

/** A filled row of a group file. `row` is its number in the file, from 1. */
export interface GroupLine {
  row: number;
  nim: string;
  name: string;
}

/** What the check reads of a waiting student of the Tahapan. */
export type FileStudent = PlacedStudent & { nim: string; cohortYear: number };

/** What the rows of a file are checked against, all read at the server. */
export interface FileFacts {
  /** The Tahapan: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
  /** The students of the Tahapan who wait for a group. */
  waiting: FileStudent[];
  /** Of the NIMs the file names, those that are in the data. */
  knownNims: ReadonlySet<string>;
  /** The names the groups in force of their angkatan are shown by. */
  takenNames: string[];
}

/** A group the file makes, with no mentor. */
export interface FileGroup extends Omit<FileStudent, "id" | "nim"> {
  /** As the file spells it in the group's first row. */
  name: string;
  studentIds: string[];
}

export interface SkippedGroupRow {
  row: number;
  /** The NIM as the file has it, cut short: it may be anything. */
  nim: string;
  reason: string;
}

export interface GroupFileRows {
  groups: FileGroup[];
  /** By their place in the file. */
  skipped: SkippedGroupRow[];
  /** Waiting students of the Tahapan that no kept row names. */
  notInFile: number;
}

function lineOf(row: NumberedRow): GroupLine {
  return { row: row.row, nim: row.cells[0] ?? "", name: row.cells[1] ?? "" };
}

/**
 * Reads a group file into its filled rows. A first row that holds a
 * column title is followed; without one the columns are read in the
 * order of the template.
 */
export function readGroupFile(text: string): Parsed<GroupLine[]> {
  const rows = readTitledRows(text, GROUP_FILE);
  if (!rows.ok) return rows;
  return { ok: true, value: rows.value.map(lineOf) };
}

/** Each NIM the rows name, once, to look the students up by. */
export function fileNims(lines: readonly GroupLine[]): string[] {
  const nims = lines.map((line) => line.nim).filter((nim) => nim !== "");
  return [...new Set(nims)];
}

/** A row that names a new student and a name that may be given. */
interface KeptLine extends GroupLine {
  student: FileStudent;
}

function repeatedNims(lines: readonly GroupLine[]): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const { nim } of lines) {
    if (nim === "") continue;
    if (seen.has(nim)) repeated.add(nim);
    seen.add(nim);
  }
  return repeated;
}

/** Why a row is skipped by itself, or the new student it names. */
function checkLine(
  line: GroupLine,
  facts: FileFacts,
  waitingByNim: ReadonlyMap<string, FileStudent>,
  repeated: ReadonlySet<string>,
): Parsed<FileStudent> {
  if (repeated.has(line.nim)) return { ok: false, error: REPEATED_NIM };
  const student = waitingByNim.get(line.nim);
  if (!student) {
    const known = facts.knownNims.has(line.nim);
    const error = known ? notWaitingStudent(facts.stage) : UNKNOWN_NIM;
    return { ok: false, error };
  }
  const problem = nameProblem(line.name, []);
  if (problem !== null) return { ok: false, error: problem };
  return { ok: true, value: student };
}

function byName(lines: KeptLine[]): Map<string, KeptLine[]> {
  const groups = new Map<string, KeptLine[]>();
  for (const line of lines) {
    const key = nameKey(line.name);
    const group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  return groups;
}

function samePlace(lines: KeptLine[]): boolean {
  const [first] = lines;
  return lines.every(
    ({ student }) =>
      student.studyProgramId === first?.student.studyProgramId &&
      student.cohortYear === first?.student.cohortYear &&
      student.entryPath === first?.student.entryPath,
  );
}

/** Why a whole group is skipped, or null when it is kept. */
function groupProblem(lines: KeptLine[], facts: FileFacts): string | null {
  if (!samePlace(lines)) return MIXED_GROUP;
  const name = lines[0]?.name ?? "";
  if (nameProblem(name, facts.takenNames) === NAME_TAKEN) return NAME_TAKEN;
  return null;
}

function groupOf(lines: KeptLine[]): FileGroup | null {
  const [first] = lines;
  if (!first) return null;
  return {
    name: first.name.trim(),
    studyProgramId: first.student.studyProgramId,
    cohortYear: first.student.cohortYear,
    entryPath: first.student.entryPath,
    studentIds: lines.map(({ student }) => student.id),
  };
}

function membersIn(groups: FileGroup[]): number {
  return groups.reduce((sum, group) => sum + group.studentIds.length, 0);
}

function skippedRow(line: GroupLine, reason: string): SkippedGroupRow {
  return { row: line.row, nim: shortLine(line.nim, SHOWN_NIM_LENGTH), reason };
}

/**
 * Decides, row by row, kept or skipped and why, and makes one group of
 * the kept rows of each Nama Kelompok, the case of its letters aside. A
 * NIM in more than one row is skipped in every row, as the file does not
 * say which group is meant. A group that holds students of more than one
 * program studi, angkatan or jalur, or that is named as a group in force, is
 * skipped whole.
 */
export function checkGroupFile(
  lines: readonly GroupLine[],
  facts: FileFacts,
): GroupFileRows {
  const repeated = repeatedNims(lines);
  const waitingByNim = new Map(facts.waiting.map((one) => [one.nim, one]));
  const kept: KeptLine[] = [];
  const skipped: SkippedGroupRow[] = [];
  for (const line of lines) {
    const checked = checkLine(line, facts, waitingByNim, repeated);
    if (checked.ok) kept.push({ ...line, student: checked.value });
    else skipped.push(skippedRow(line, checked.error));
  }

  const groups: FileGroup[] = [];
  for (const groupLines of byName(kept).values()) {
    const problem = groupProblem(groupLines, facts);
    if (problem !== null) {
      for (const line of groupLines) skipped.push(skippedRow(line, problem));
      continue;
    }
    const group = groupOf(groupLines);
    if (group) groups.push(group);
  }

  return {
    groups,
    skipped: skipped.sort((a, b) => a.row - b.row),
    notInFile: facts.waiting.length - membersIn(groups),
  };
}

/** What the screen shows of a checked file before it is saved. */
export interface GroupFilePreview {
  groups: number;
  members: number;
  /** Waiting students of the Tahapan that no group of the file holds. */
  notInFile: number;
  skipped: number;
  /** The first skipped rows, by their place in the file. */
  firstSkipped: SkippedGroupRow[];
}

export function groupFilePreviewOf(rows: GroupFileRows): GroupFilePreview {
  return {
    groups: rows.groups.length,
    members: membersIn(rows.groups),
    notInFile: rows.notInFile,
    skipped: rows.skipped.length,
    firstSkipped: rows.skipped.slice(0, PREVIEW_SKIPPED),
  };
}

/**
 * A group of the file with its number, from 1 within its program studi,
 * angkatan and jalur.
 */
export type NumberedFileGroup = FileGroup & { number: number };

export function numberFileGroups(groups: FileGroup[]): NumberedFileGroup[] {
  const counts = new Map<string, number>();
  return groups.map((group) => {
    const place = `${group.entryPath} ${group.studyProgramId} ${group.cohortYear}`;
    const number = (counts.get(place) ?? 0) + 1;
    counts.set(place, number);
    return { ...group, number };
  });
}
