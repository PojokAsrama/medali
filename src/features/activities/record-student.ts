import { and, asc, eq, ilike, or } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { stageInSql } from "@/academic-periods/semester-in-sql";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { containsPattern } from "@/db/contains-pattern";
import { isUuid } from "@/db/is-uuid";
import { students, studyPrograms } from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { searchText } from "@/ui/search-text";
import type { RecordStudent } from "./manual-record";
import { mayVerify } from "./may-verify";

/** How many students one search offers. */
export const RECORD_SEARCH_LIMIT = 10;

/**
 * The Aktif students whose name or NIM holds the text, by name, 10 at
 * most, for an account that may verify attendance. Anyone else is
 * offered nobody.
 */
export async function searchRecordStudents(
  db: Database,
  account: AccountForAccess,
  query: unknown,
): Promise<RecordStudent[]> {
  if (!mayVerify(account)) return [];
  return findActiveStudents(db, query);
}

/**
 * The Aktif students whose name or NIM holds the text, by name, 10 at
 * most. An empty or too long text finds nobody, and so does what is no
 * text at all: `query` comes from outside. Whether the account may ask
 * is checked by the caller.
 */
export async function findActiveStudents(
  db: Database,
  query: unknown,
): Promise<RecordStudent[]> {
  const text = typeof query === "string" ? searchText(query) : null;
  if (text === null) return [];
  const pattern = containsPattern(text);
  return db
    .select({
      id: students.id,
      name: students.name,
      nim: students.nim,
      program: studyPrograms.name,
    })
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .where(
      and(
        ACTIVE_MEMBER,
        or(ilike(students.name, pattern), ilike(students.nim, pattern)),
      ),
    )
    .orderBy(asc(students.name), asc(students.nim))
    .limit(RECORD_SEARCH_LIMIT);
}

/** An Aktif student, with what tells which schedules are meant for them. */
export interface ActiveStudent {
  id: string;
  name: string;
  cohortYear: number;
  /** Their own Tahapan on the day read. */
  stage: number;
  /** Null for a student with no class. */
  className: string | null;
}

/**
 * One Aktif student, or null when there is none with that key. Whether
 * the account may ask is checked by the caller. `id` comes from outside
 * and is not trusted.
 */
export async function readActiveStudent(
  db: Database,
  id: unknown,
  day: string = campusDay(),
): Promise<ActiveStudent | null> {
  if (typeof id !== "string" || !isUuid(id)) return null;
  const [student] = await db
    .select({
      id: students.id,
      name: students.name,
      cohortYear: students.cohortYear,
      stage: stageInSql(day),
      className: students.className,
    })
    .from(students)
    .where(and(eq(students.id, id), ACTIVE_MEMBER));
  return student ?? null;
}
