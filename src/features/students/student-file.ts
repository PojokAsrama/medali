import { EMAIL_IN_USE } from "@/auth/account-email";
import {
  type NumberedRow,
  readTitledRows,
  type TitledFile,
} from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import { fileReason } from "./file-reasons";
import { isNim } from "./input-limits";
import {
  FILE_COLUMNS,
  type FileCells,
  OPTIONAL_COLUMNS,
} from "./student-file-columns";
import {
  type InputContext,
  parseStudent,
  type StudentInput,
} from "./student-input";
import { rowFields } from "./student-row";
import {
  type RegisteredStudent,
  type StudentUpdate,
  updateOf,
} from "./student-update";

/** A row that may be saved. `row` is its number in the file, from 1. */
export interface ReadyRow {
  row: number;
  student: StudentInput;
}

export interface SkippedRow {
  row: number;
  /** The NIM as the file has it, cut short: it may be anything. */
  nim: string;
  reason: string;
}

/** A row that may be saved over the data of a registered student. */
export interface UpdateRow {
  row: number;
  student: RegisteredStudent;
  update: StudentUpdate;
}

export interface FileRows {
  ready: ReadyRow[];
  /** Rows that break a rule: the file must be corrected for these. */
  skipped: SkippedRow[];
  /**
   * Rows that are in order, but cannot be saved for their student: a
   * removed one has the NIM, or the student changed at the same moment.
   */
  registered: SkippedRow[];
  /** Rows that change the data of a registered student. */
  updated: UpdateRow[];
  /** Rows of a registered student that has all their data already. */
  unchanged: SkippedRow[];
  /** Rows left out because a later row has the same NIM. */
  repeated: number;
}

const SHOWN_NIM_LENGTH = 20;
const REGISTERED = "NIM sudah terdaftar.";
const UNCHANGED = "Datanya sudah sama.";
const CHANGED_SINCE =
  "Data mahasiswa ini baru saja diubah orang lain. Unggah berkas lagi untuk baris ini.";

/** How a student file is read: by its titles, or in the template's order. */
const STUDENT_FILE: TitledFile = {
  columns: FILE_COLUMNS,
  optional: OPTIONAL_COLUMNS,
  startsRecord: isNim,
  noun: "mahasiswa",
};

/** The cells of a row, which are in the order of the template. */
function cellsOf(row: NumberedRow): FileCells {
  function cell(templatePlace: number): string {
    return row.cells[templatePlace] ?? "";
  }
  return {
    nim: cell(0),
    nama: cell(1),
    prodi: cell(2),
    jalur: cell(3),
    jenis_kelamin: cell(4),
    angkatan: cell(5),
    kelas: cell(6),
    provinsi: cell(7),
    instansi_asal: cell(8),
    afirmasi: cell(9),
    pembibitan: cell(10),
    internasional: cell(11),
    status: cell(12),
    email: cell(13),
    agama: cell(14),
    tanggal_lahir: cell(15),
    tempat_lahir: cell(16),
  };
}

/** Keeps the last row of each NIM, in the place of the first. */
function lastOfEachNim(rows: ReadyRow[]): ReadyRow[] {
  const byNim = new Map<string, ReadyRow>();
  for (const row of rows) byNim.set(row.student.nim, row);
  return [...byNim.values()];
}

function checkRows(rows: NumberedRow[], context: InputContext): FileRows {
  const ready: ReadyRow[] = [];
  const skipped: SkippedRow[] = [];
  for (const row of rows) {
    const cells = cellsOf(row);
    const parsed = parseStudent(rowFields(cells, context.programs), context);
    if (parsed.ok) {
      ready.push({ row: row.row, student: parsed.value });
    } else {
      const nim = cells.nim.slice(0, SHOWN_NIM_LENGTH);
      const reason = fileReason(parsed.error, cells, context);
      skipped.push({ row: row.row, nim, reason });
    }
  }
  const unique = lastOfEachNim(ready);
  return {
    ready: unique,
    skipped,
    registered: [],
    updated: [],
    unchanged: [],
    repeated: ready.length - unique.length,
  };
}

/**
 * Reads a student file and decides, row by row, ready or skipped and why,
 * by the rules of the form. A first row that holds a column title is
 * followed, and must then name every column; without one the columns are
 * read in the order of the template. Whether a NIM is already registered
 * is not known here: `sortRegistered` adds that.
 */
export function readStudentFile(
  text: string,
  context: InputContext,
): Parsed<FileRows> {
  const rows = readTitledRows(text, STUDENT_FILE);
  if (!rows.ok) return rows;
  return { ok: true, value: checkRows(rows.value, context) };
}

/**
 * Takes the ready rows whose NIM is already registered out of the ready
 * ones, and keeps them apart from the rows that break a rule.
 */
export function skipRegistered(
  rows: FileRows,
  registered: ReadonlySet<string>,
): FileRows {
  const taken = rows.ready.filter((row) => registered.has(row.student.nim));
  const added = taken.map(({ row, student }) => ({
    row,
    nim: student.nim,
    reason: REGISTERED,
  }));
  return {
    ...rows,
    ready: rows.ready.filter((row) => !registered.has(row.student.nim)),
    registered: [...rows.registered, ...added].sort((a, b) => a.row - b.row),
  };
}

function byRow<T extends { row: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.row - b.row);
}

/**
 * Takes the ready rows whose NIM a student has out of the ready ones. A
 * row of a removed student is skipped as registered, and one that holds
 * nothing the student does not have already as unchanged; the others
 * change the data of their student. `found` holds the students by NIM.
 */
export function sortRegistered(
  rows: FileRows,
  found: ReadonlyMap<string, RegisteredStudent>,
): FileRows {
  const ready: ReadyRow[] = [];
  const registered = [...rows.registered];
  const updated = [...rows.updated];
  const unchanged = [...rows.unchanged];
  for (const { row, student: input } of rows.ready) {
    const student = found.get(input.nim);
    const skipped = { row, nim: input.nim };
    if (!student) {
      ready.push({ row, student: input });
      continue;
    }
    if (student.removed) {
      registered.push({ ...skipped, reason: REGISTERED });
      continue;
    }
    const update = updateOf(student, input);
    if (update) updated.push({ row, student, update });
    else unchanged.push({ ...skipped, reason: UNCHANGED });
  }
  return {
    ...rows,
    ready,
    registered: byRow(registered),
    updated: byRow(updated),
    unchanged: byRow(unchanged),
  };
}

/**
 * Takes the updated rows whose student was not saved, because they were
 * changed or removed at the same moment, out of the updated ones, and
 * keeps them apart with why. `completed` holds the NIMs that were saved.
 */
export function skipChangedSince(
  rows: FileRows,
  completed: ReadonlySet<string>,
): FileRows {
  const missed = rows.updated.filter(
    ({ student }) => !completed.has(student.nim),
  );
  const added = missed.map(({ row, student }) => ({
    row,
    nim: student.nim,
    reason: CHANGED_SINCE,
  }));
  return {
    ...rows,
    updated: rows.updated.filter(({ student }) => completed.has(student.nim)),
    registered: byRow([...rows.registered, ...added]),
  };
}

/** A row that puts an address on an account, new or registered. */
interface RowEmail {
  row: number;
  nim: string;
  email: string;
}

/**
 * The addresses the rows put on accounts, in the order of the file: of a
 * new student the one the row has, of a registered one the new one.
 */
export function rowEmailsOf(rows: FileRows): RowEmail[] {
  const fromReady = rows.ready.flatMap(({ row, student }) =>
    student.email === null
      ? []
      : [{ row, nim: student.nim, email: student.email }],
  );
  const fromUpdated = rows.updated.flatMap(({ row, student, update }) =>
    update.email === null
      ? []
      : [{ row, nim: student.nim, email: update.email }],
  );
  return byRow([...fromReady, ...fromUpdated]);
}

/**
 * The rows whose address cannot be saved: one that an account holds
 * already (`inUse`), and one that an earlier row of the file carries, so
 * that the first row with an address keeps it.
 */
function rowsWithUsedEmail(
  rows: FileRows,
  inUse: ReadonlySet<string>,
): RowEmail[] {
  const taken = new Set(inUse);
  const refused: RowEmail[] = [];
  for (const rowEmail of rowEmailsOf(rows)) {
    if (taken.has(rowEmail.email)) refused.push(rowEmail);
    taken.add(rowEmail.email);
  }
  return refused;
}

/**
 * Takes the rows whose address is already used out of the ready and the
 * updated ones, and puts them with the rows that break a rule: the file
 * must be corrected for them. Nothing of such a row is saved. A row that
 * puts no address on an account is never taken out.
 */
export function skipUsedEmails(
  rows: FileRows,
  inUse: ReadonlySet<string>,
): FileRows {
  const refused = rowsWithUsedEmail(rows, inUse);
  const refusedRows = new Set(refused.map(({ row }) => row));
  const added = refused.map(({ row, nim }) => ({
    row,
    nim,
    reason: EMAIL_IN_USE,
  }));
  return {
    ...rows,
    ready: rows.ready.filter(({ row }) => !refusedRows.has(row)),
    updated: rows.updated.filter(({ row }) => !refusedRows.has(row)),
    skipped: byRow([...rows.skipped, ...added]),
  };
}
