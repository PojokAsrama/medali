import {
  type EnteredSemester,
  enteredOn,
} from "@/academic-periods/entered-semester";
import type { StudentInput } from "./student-input";

/** The data of a registered student that a file fills in or replaces. */
const FILLED_BY_FILE = [
  "religion",
  "birthDate",
  "birthPlace",
  "className",
  "province",
  "originAgency",
  "status",
] as const;

/** The Semester and Tahapan a file sets, which go on the student together. */
const SEMESTER_FIELDS = ["semester", "stage"] as const;

type FilledField = (typeof FILLED_BY_FILE)[number];

/**
 * A file row as read for a registered student: an empty Agama, Tanggal
 * lahir, Tempat lahir or Status cell is null, and keeps what the student
 * has.
 */
export type RowStudent = Omit<
  StudentInput,
  "religion" | "birthDate" | "birthPlace" | "status"
> & {
  religion: StudentInput["religion"] | null;
  birthDate: string | null;
  birthPlace: string | null;
  status: StudentInput["status"] | null;
};

/** A student found by the NIM of a file row, as stored now. */
export type RegisteredStudent = {
  [Field in FilledField]: StudentInput[Field] | null;
} & {
  id: string;
  nim: string;
  name: string;
  entryPath: StudentInput["entryPath"];
  /** How many times the record was saved: the save is checked by it. */
  version: number;
  /** The Semester the student is in on the day of the file. */
  semester: number;
  /** The Tahapan the student is in now. */
  stage: number;
  /** Whether that semester is the first or the second in the Tahapan. */
  semesterInStage: number;
  removed: boolean;
  /** Null for a student who has no account yet. */
  accountId: string | null;
  email: string | null;
};

/** What saving a row changes of a registered student. */
export interface StudentUpdate {
  fields: Partial<Pick<StudentInput, FilledField> & EnteredSemester>;
  /** The address to put on the student's account, or null to keep it. */
  email: string | null;
}

/**
 * Whether the file's value of a field goes on the student. An empty cell
 * never clears what the student has. An Instansi asal belongs only to a
 * student on the Alih program jalur, which a file does not change.
 */
function takesValue(
  student: RegisteredStudent,
  field: FilledField,
  value: string | null,
): value is string {
  if (value === null) return false;
  if (field === "originAgency" && student.entryPath !== "transfer") {
    return false;
  }
  return value !== student[field];
}

/** The address of the row, when it is not the one the account holds. */
function newEmail(student: RegisteredStudent, input: RowStudent) {
  if (input.email === null) return null;
  const hasIt = student.accountId !== null && student.email === input.email;
  return hasIt ? null : input.email;
}

function changesSemester(student: RegisteredStudent, input: RowStudent) {
  return SEMESTER_FIELDS.some((field) => input[field] !== student[field]);
}

/**
 * What a file row changes of a registered student, or null when the row
 * has nothing they do not have already. Only the fields a file fills in
 * and the address are changed; the other columns of the row are left. A
 * Semester and Tahapan that differ from the student's are set `today`,
 * and so are those of a student whose status changes, so that one who
 * stops being Aktif stops moving on from there.
 */
export function updateOf(
  student: RegisteredStudent,
  input: RowStudent,
  today: string,
): StudentUpdate | null {
  const fields: StudentUpdate["fields"] = {};
  for (const field of FILLED_BY_FILE) {
    const value = input[field];
    if (takesValue(student, field, value)) {
      Object.assign(fields, { [field]: value });
    }
  }
  if (changesSemester(student, input) || fields.status !== undefined) {
    Object.assign(fields, enteredOn(input, student, today));
  }
  const email = newEmail(student, input);
  if (Object.keys(fields).length === 0 && email === null) return null;
  return { fields, email };
}
