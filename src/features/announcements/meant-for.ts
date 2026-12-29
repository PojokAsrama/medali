import { and, eq, type SQL, sql } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { announcementPosters, students } from "@/db/schema";

/**
 * Whether a poster is for the student of an account, as the database asks
 * it. The angkatan and the study program are read from the student's own
 * record. An account with no record sees only what is for every student.
 */
export async function meantFor(
  db: Database,
  account: AccountForAccess,
): Promise<SQL | undefined> {
  const { cohortYears, studyProgramIds } = announcementPosters;
  const [student] =
    account.studentId === null
      ? []
      : await db
          .select({
            cohortYear: students.cohortYear,
            studyProgramId: students.studyProgramId,
          })
          .from(students)
          .where(eq(students.id, account.studentId));
  const cohort = student?.cohortYear ?? null;
  const program = student?.studyProgramId ?? null;
  return and(
    sql`(${cohortYears} = '{}' or ${cohort}::smallint = any(${cohortYears}))`,
    sql`(${studyProgramIds} = '{}' or ${program}::integer = any(${studyProgramIds}))`,
  );
}
