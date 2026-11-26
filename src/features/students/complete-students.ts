import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, students } from "@/db/schema";
import { recordEmailChange } from "./account-email-change";
import { addStudentAccounts, type StudentOwner } from "./add-student";
import type { UpdateRow } from "./student-file";

/** Puts an address on a student's account, and logs the change. */
async function putEmailOn(
  db: Database,
  accountId: string,
  email: string,
  by: string,
): Promise<void> {
  const [before] = await db
    .select({ email: accounts.email })
    .from(accounts)
    .where(eq(accounts.id, accountId));
  if (!before) throw new Error("A student account is not there.");
  await db.update(accounts).set({ email }).where(eq(accounts.id, accountId));
  await recordEmailChange(db, accountId, before.email, email, by);
}

/**
 * Saves each row of a file over the data of its registered student, and
 * raises the version of the record. A student who is no longer as the
 * check found them, changed or removed since, is left as that change left
 * them: the version is what tells. The row's address goes on the
 * student's account, and a student with no account gets one with it.
 * Each address is logged as the work of the account `by`. Gives the NIMs
 * of the students saved.
 */
export async function completeStudents(
  db: Database,
  rows: UpdateRow[],
  by: string,
): Promise<string[]> {
  const completed: string[] = [];
  const owners: StudentOwner[] = [];
  for (const { student, update } of rows) {
    const [saved] = await db
      .update(students)
      .set({ ...update.fields, version: student.version + 1 })
      .where(
        and(
          eq(students.id, student.id),
          eq(students.version, student.version),
          isNull(students.deletedAt),
        ),
      )
      .returning({ id: students.id });
    if (!saved) continue;
    completed.push(student.nim);
    if (update.email === null) continue;
    if (student.accountId === null) {
      owners.push({ id: student.id, name: student.name, email: update.email });
    } else {
      await putEmailOn(db, student.accountId, update.email, by);
    }
  }
  await addStudentAccounts(db, owners, by);
  return completed;
}
