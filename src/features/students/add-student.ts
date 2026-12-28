import type { Database } from "@/db/connect";
import {
  accountRoles,
  accounts,
  emailChanges,
  roleChanges,
  students,
} from "@/db/schema";
import { emailChangeOf } from "./email-change";

type StudentRecord = Omit<typeof students.$inferInsert, "id" | "createdAt">;

export interface NewStudent extends StudentRecord {
  /**
   * The campus address the student's account is to hold, already checked
   * and in small letters. Without one the student cannot sign in yet.
   */
  email?: string | null;
}

export interface AddedStudent {
  studentId: string;
  accountId: string;
  nim: string;
}

/**
 * The most students written in one request: each takes about 20 values,
 * and PostgreSQL takes at most 65.535 in one request.
 */
const STUDENTS_PER_INSERT = 1000;

function recordOf({ email: _onTheAccount, ...record }: NewStudent) {
  return record satisfies StudentRecord;
}

function emailsByNim(newStudents: NewStudent[]): Map<string, string | null> {
  return new Map(newStudents.map(({ nim, email }) => [nim, email ?? null]));
}

/** Writes the address each new account came with to the address change log. */
async function logAddedEmails(
  db: Database,
  added: { accountId: string; email: string | null }[],
  by: string,
): Promise<void> {
  const lines = added.flatMap(({ accountId, email }) => {
    const change = emailChangeOf(null, email);
    return change ? [{ accountId, changedBy: by, ...change }] : [];
  });
  if (lines.length === 0) return;
  await db.insert(emailChanges).values(lines);
}

/** A student who is to get their own account. */
export interface StudentOwner {
  id: string;
  name: string;
  email: string | null;
}

export interface AddedAccount {
  accountId: string;
  studentId: string | null;
  email: string | null;
}

/**
 * Gives each of these students their own account with the student role,
 * and with the address they come with. The role and each address are
 * logged as the work of the account `by`. The database keeps one address
 * to one active account: when another account holds one of them the
 * write fails.
 */
export async function addStudentAccounts(
  db: Database,
  owners: StudentOwner[],
  by: string,
): Promise<AddedAccount[]> {
  if (owners.length === 0) return [];
  const added = await db
    .insert(accounts)
    .values(
      owners.map(({ id, name, email }) => ({ name, studentId: id, email })),
    )
    .returning({
      accountId: accounts.id,
      studentId: accounts.studentId,
      email: accounts.email,
    });
  if (added.length !== owners.length) {
    throw new Error("Not every student account was added.");
  }
  await logAddedEmails(db, added, by);

  await db
    .insert(accountRoles)
    .values(
      added.map(({ accountId }) => ({ accountId, role: "student" as const })),
    );
  await db.insert(roleChanges).values(
    added.map(({ accountId }) => ({
      accountId,
      changedBy: by,
      action: "added" as const,
      rolesBefore: [],
      rolesAfter: ["student" as const],
    })),
  );
  return added;
}

/**
 * Keeps student records, and gives each student their own account. The
 * student role given is logged as the work of the account `by`. A student
 * whose NIM is already used is left out and gets nothing: the database
 * decides that, so two people adding the same NIM at once cannot both
 * succeed. Gives the students that were added.
 *
 * An address goes on the student's account. The database keeps one
 * address to one active account: when another account holds one of them
 * the write fails, and nobody is added. Each address is logged as added,
 * as the work of the account `by`.
 *
 * Every student is added whole or not at all, in at most five requests
 * to the database for each 1.000 students: PostgreSQL takes a limited
 * number of values in one request.
 */
export async function addStudents(
  db: Database,
  newStudents: NewStudent[],
  by: string,
): Promise<AddedStudent[]> {
  if (newStudents.length === 0) return [];
  return db.transaction(async (tx) => {
    const added: AddedStudent[] = [];
    for (
      let start = 0;
      start < newStudents.length;
      start += STUDENTS_PER_INSERT
    ) {
      const part = newStudents.slice(start, start + STUDENTS_PER_INSERT);
      added.push(...(await addStudentPart(tx, part, by)));
    }
    return added;
  });
}

/** Adds these students and their accounts, in one go of five requests. */
async function addStudentPart(
  db: Database,
  newStudents: NewStudent[],
  by: string,
): Promise<AddedStudent[]> {
  const records = await db
    .insert(students)
    .values(newStudents.map(recordOf))
    .onConflictDoNothing({ target: students.nim })
    .returning({ id: students.id, name: students.name, nim: students.nim });
  if (records.length === 0) return [];

  const emails = emailsByNim(newStudents);
  const added = await addStudentAccounts(
    db,
    records.map(({ id, name, nim }) => ({
      id,
      name,
      email: emails.get(nim) ?? null,
    })),
    by,
  );
  const nims = new Map(records.map(({ id, nim }) => [id, nim]));
  return added.map(({ accountId, studentId }) => {
    const nim = studentId ? nims.get(studentId) : undefined;
    if (!studentId || !nim) {
      throw new Error("A student account has no student.");
    }
    return { accountId, studentId, nim };
  });
}

/** Adds one student with their account, or gives null when the NIM is used. */
export async function addStudent(
  db: Database,
  student: NewStudent,
  by: string,
): Promise<AddedStudent | null> {
  const [added] = await addStudents(db, [student], by);
  return added ?? null;
}
