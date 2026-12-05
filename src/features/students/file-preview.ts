import { stageName } from "@/academic-periods/stages";
import type { StudyProgram } from "@/db/study-programs";
import { PREVIEW_ROWS, PREVIEW_SKIPPED } from "@/files/csv-file";
import { shownBirthDate } from "./birth-date";
import { ENTRY_PATH_LABELS, RELIGION_LABELS, STATUS_LABELS } from "./labels";
import type { FileRows, SkippedRow, UpdateRow } from "./student-file";
import type { StudentInput } from "./student-input";
import type { RegisteredStudent, StudentUpdate } from "./student-update";

const NOT_FILLED = "-";
const YES = "ya";
const SEX_LETTERS: Record<StudentInput["sex"], string> = {
  male: "L",
  female: "P",
};

/** A row that changes a registered student, as the screen shows it. */
export interface UpdatedShown {
  row: number;
  nim: string;
  /** The name the student has, which a file does not change. */
  name: string;
  /** Each field the row changes, with its new value. */
  changes: string;
}

/** What the screen shows of a checked file. */
export interface FilePreview {
  ready: number;
  /** The first ready rows, each as its cells in the order of the template. */
  firstRows: string[][];
  /** Rows that change the data of a registered student. */
  updated: number;
  firstUpdated: UpdatedShown[];
  /** Rows of a registered student skipped because nothing is new. */
  unchanged: number;
  /** Rows skipped because they break a rule. */
  broken: number;
  /** Rows skipped only because their NIM is already registered. */
  registered: number;
  /**
   * The first skipped rows: those that break a rule come first, because
   * they are the ones to correct in the file.
   */
  firstSkipped: SkippedRow[];
  repeated: number;
}

function ticked(yes: boolean): string {
  return yes ? YES : NOT_FILLED;
}

function cellsOf(student: StudentInput, programs: StudyProgram[]): string[] {
  const program = programs.find((one) => one.id === student.studyProgramId);
  return [
    student.nim,
    student.name,
    program?.name ?? NOT_FILLED,
    ENTRY_PATH_LABELS[student.entryPath],
    SEX_LETTERS[student.sex],
    String(student.cohortYear),
    student.className ?? "",
    student.province ?? NOT_FILLED,
    student.originAgency ?? NOT_FILLED,
    ticked(student.isAffirmation),
    ticked(student.isSeedling),
    ticked(student.isInternational),
    STATUS_LABELS[student.status],
    student.email ?? NOT_FILLED,
    RELIGION_LABELS[student.religion],
    shownBirthDate(student.birthDate),
    student.birthPlace,
    `Semester ${student.semester}`,
    stageName(student.stage),
  ];
}

/** The fields an update shows; the rest go with the Semester and Tahapan. */
type ChangedField = Exclude<
  keyof StudentUpdate["fields"],
  "semesterInStage" | "semesterSetOn"
>;

/** The fields an update may change, with the names the screen gives them. */
const CHANGED_FIELDS: readonly (readonly [ChangedField, string])[] = [
  ["religion", "Agama"],
  ["birthDate", "Tanggal lahir"],
  ["birthPlace", "Tempat lahir"],
  ["className", "Kelas"],
  ["province", "Provinsi"],
  ["originAgency", "Instansi asal"],
  ["status", "Status"],
  ["semester", "Semester"],
  ["stage", "Tahapan"],
];

function shownValue(field: ChangedField, update: StudentUpdate): string {
  const { religion, birthDate, status, semester, stage } = update.fields;
  if (field === "semester" && semester) return `Semester ${semester}`;
  if (field === "stage" && stage) return stageName(stage);
  if (field === "religion" && religion) return RELIGION_LABELS[religion];
  if (field === "status" && status) return STATUS_LABELS[status];
  if (field === "birthDate" && birthDate) return shownBirthDate(birthDate);
  return String(update.fields[field] ?? NOT_FILLED);
}

/**
 * Each field an update changes with its new value, the address last. A
 * Semester and Tahapan set again only because the status changes are not
 * named: they stay as they are.
 */
function changesOf(update: StudentUpdate, student: RegisteredStudent): string {
  const changed = CHANGED_FIELDS.filter(([field]) => {
    const value = update.fields[field];
    return value !== undefined && value !== student[field];
  });
  const shown = changed.map(
    ([field, label]) => `${label}: ${shownValue(field, update)}`,
  );
  if (update.email !== null) shown.push(`Email: ${update.email}`);
  return shown.join("; ");
}

function updatedShown({ row, student, update }: UpdateRow): UpdatedShown {
  return {
    row,
    nim: student.nim,
    name: student.name,
    changes: changesOf(update, student),
  };
}

export function previewOf(
  rows: FileRows,
  programs: StudyProgram[],
): FilePreview {
  const first = rows.ready.slice(0, PREVIEW_ROWS);
  const skipped = [...rows.skipped, ...rows.registered, ...rows.unchanged];
  const firstUpdated = rows.updated.slice(0, PREVIEW_ROWS);
  return {
    ready: rows.ready.length,
    firstRows: first.map(({ student }) => cellsOf(student, programs)),
    updated: rows.updated.length,
    firstUpdated: firstUpdated.map(updatedShown),
    unchanged: rows.unchanged.length,
    broken: rows.skipped.length,
    registered: rows.registered.length,
    firstSkipped: skipped.slice(0, PREVIEW_SKIPPED),
    repeated: rows.repeated,
  };
}
