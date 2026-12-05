import { and, eq, isNull, sql } from "drizzle-orm";
import { placeOn } from "@/academic-periods/entered-semester";
import { readPeriodStarts } from "@/academic-periods/stored-periods";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { accounts, students } from "@/db/schema";
import { checkFileShape, readFileText } from "@/files/csv-file";
import type { Parsed } from "@/parsed";
import { type FilePreview, previewOf } from "./file-preview";
import { type Actor, NOT_ALLOWED } from "./input-student";
import {
  type FileRows,
  readStudentFile,
  rowEmailsOf,
  skipUsedEmails,
  sortRegistered,
} from "./student-file";
import type { InputContext } from "./student-input";
import type { RegisteredStudent } from "./student-update";

/**
 * Whether a text column is one of these values. They go as one list, since
 * a file may hold more rows than PostgreSQL takes values in one request.
 */
function oneOf(
  column: typeof students.nim | typeof accounts.email,
  values: string[],
) {
  return sql`${column} = any(${sql.param([...new Set(values)])}::text[])`;
}

/** A file as the browser sends it: nothing in it is trusted. */
export interface UploadedFile {
  name: string;
  bytes: Uint8Array;
}

/**
 * The students who have one of these NIMs, by NIM, with their account
 * and its address, and the Semester and Tahapan they are in on `day`. A
 * removed student counts: the record is kept, so the NIM stays taken.
 */
async function registeredAmong(
  db: Database,
  nims: string[],
  day: string,
): Promise<Map<string, RegisteredStudent>> {
  if (nims.length === 0) return new Map();
  const found = await db
    .select({
      id: students.id,
      nim: students.nim,
      name: students.name,
      entryPath: students.entryPath,
      version: students.version,
      deletedAt: students.deletedAt,
      accountId: accounts.id,
      email: accounts.email,
      religion: students.religion,
      birthDate: students.birthDate,
      birthPlace: students.birthPlace,
      className: students.className,
      province: students.province,
      originAgency: students.originAgency,
      status: students.status,
      semester: students.semester,
      stage: students.stage,
      semesterInStage: students.semesterInStage,
      semesterSetOn: students.semesterSetOn,
    })
    .from(students)
    .leftJoin(accounts, eq(accounts.studentId, students.id))
    .where(oneOf(students.nim, nims));
  const starts = await readPeriodStarts(db);
  return new Map(
    found.map(({ deletedAt, semesterSetOn, ...student }) => {
      const entered = { ...student, semesterSetOn };
      const isActive = student.status === "active";
      const now = placeOn(entered, isActive, starts, day);
      return [student.nim, { ...student, ...now, removed: deletedAt !== null }];
    }),
  );
}

/**
 * Which of these addresses an account holds. A removed account does not
 * count: its address is free again, as the database's rule has it.
 */
async function emailsInUseAmong(
  db: Database,
  emails: string[],
): Promise<Set<string>> {
  if (emails.length === 0) return new Set();
  const found = await db
    .select({ email: accounts.email })
    .from(accounts)
    .where(and(oneOf(accounts.email, emails), isNull(accounts.deletedAt)));
  return new Set(found.flatMap(({ email }) => (email === null ? [] : [email])));
}

/**
 * Reads a sent file from the start and decides, row by row, ready,
 * updating a registered student, or skipped. Saves nothing, and keeps
 * nothing of the file. A row of a removed student, or with nothing new,
 * is set apart first, so its address takes none away from a row that
 * can be saved.
 */
export async function checkStudentFile(
  db: Database,
  file: UploadedFile,
  context: InputContext,
): Promise<Parsed<FileRows>> {
  const wrongShape = checkFileShape(file.name, file.bytes.length);
  if (wrongShape) return { ok: false, error: wrongShape };
  const text = readFileText(file.bytes);
  if (!text.ok) return text;
  const rows = readStudentFile(text.value, context);
  if (!rows.ok) return rows;

  const nims = [
    ...rows.value.ready.map((row) => row.student.nim),
    ...rows.value.incomplete.map((row) => row.nim),
  ];
  const registered = await registeredAmong(db, nims, context.today);
  const sorted = sortRegistered(rows.value, registered, context.today);
  const emails = rowEmailsOf(sorted).map(({ email }) => email);
  const inUse = await emailsInUseAmong(db, emails);
  return { ok: true, value: skipUsedEmails(sorted, inUse) };
}

/** What a file would do if it were saved now. Saves nothing. */
export async function previewStudentFile(
  db: Database,
  actor: Actor,
  file: UploadedFile,
  context: InputContext,
): Promise<Parsed<FilePreview>> {
  if (!may(actor.roles, "input_new_students")) return NOT_ALLOWED;
  const rows = await checkStudentFile(db, file, context);
  if (!rows.ok) return rows;
  return { ok: true, value: previewOf(rows.value, context.programs) };
}
