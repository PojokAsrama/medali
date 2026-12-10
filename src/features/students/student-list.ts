import {
  and,
  asc,
  count,
  desc,
  eq,
  isNull,
  ne,
  type SQL,
  sql,
} from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import {
  accounts,
  mentorGroupMembers,
  mentorGroupMentors,
  students,
  studyPrograms,
} from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import { type DormDay, dormInSql, livesIn } from "@/dorms/resident-condition";
import { PAGE_SIZE, pageWithin } from "@/ui/list-pages";
import type { CategoryField } from "./labels";
import type { ListCohorts } from "./list-cohorts";
import { fromAgency, fromProvince, inStage } from "./stage-origin-conditions";
import { matchesSearch } from "./student-conditions";
import {
  type DormChoice,
  type EntryPath,
  NO_DORM,
  type StatusChoice,
  type StudentListFilters,
} from "./student-list-address";

type Student = typeof students.$inferSelect;

/** One row of the Mahasiswa table. */
export interface ListedStudent {
  /** The id of the record, which the address of the detail names. */
  id: string;
  nim: string;
  name: string;
  status: Student["status"];
  isAffirmation: boolean;
  isSeedling: boolean;
  isInternational: boolean;
  isBlended: boolean;
  studyProgram: string;
  entryPath: Student["entryPath"];
  originAgency: string | null;
  cohortYear: number;
  className: string | null;
  province: string | null;
  /** The Semester the student is in on the day of the list. */
  semester: number;
  /** The Tahapan the student is in on the day of the list. */
  stage: number;
  /** The mentor of today of the student's group. Null without one. */
  mentorName: string | null;
  /** The dorm the student lives in today. Null for one who lives in none. */
  dorm: DormId | null;
}

const ROW = {
  id: students.id,
  nim: students.nim,
  name: students.name,
  status: students.status,
  isAffirmation: students.isAffirmation,
  isSeedling: students.isSeedling,
  isInternational: students.isInternational,
  isBlended: students.isBlended,
  studyProgram: studyPrograms.name,
  entryPath: students.entryPath,
  originAgency: students.originAgency,
  cohortYear: students.cohortYear,
  className: students.className,
  province: students.province,
  mentorName: accounts.name,
};

/** The mentor line of today of the group a student is in. */
const HELD_TODAY = and(
  eq(mentorGroupMentors.groupId, mentorGroupMembers.groupId),
  isNull(mentorGroupMentors.endsOn),
);

const WITH_STATUS: Record<StatusChoice, SQL | undefined> = {
  current: ne(students.status, "inactive"),
  all: undefined,
  inactive: eq(students.status, "inactive"),
};

function inCohort(year: number | null): SQL | undefined {
  return year === null ? undefined : eq(students.cohortYear, year);
}

function inProgram(id: number | null): SQL | undefined {
  return id === null ? undefined : eq(students.studyProgramId, id);
}

function byPath(path: EntryPath | null): SQL | undefined {
  return path === null ? undefined : eq(students.entryPath, path);
}

function inCategory(field: CategoryField | null): SQL | undefined {
  return field === null ? undefined : eq(students[field], true);
}

/**
 * The students of one Asrama choice: the residents of a dorm, or those
 * who live in none.
 */
export function ofDormChoice(choice: DormChoice, dormDay: DormDay): SQL {
  if (choice === NO_DORM) return sql`${dormInSql(dormDay)} is null`;
  return livesIn(choice, dormDay);
}

function inDorm(choice: DormChoice | null, dormDay: DormDay): SQL | undefined {
  return choice === null ? undefined : ofDormChoice(choice, dormDay);
}

/**
 * The students an account may see that match every filter. The Asrama
 * filter reads the day of the dorm rule from `cohorts`.
 */
export function found(
  limit: RowLimit,
  filters: StudentListFilters,
  cohorts: ListCohorts,
): SQL | undefined {
  return and(
    visibleTo(limit),
    WITH_STATUS[filters.status],
    inCohort(filters.cohortYear),
    matchesSearch(filters.query),
    inProgram(filters.studyProgramId),
    byPath(filters.entryPath),
    inCategory(filters.category),
    inStage(filters.stageNo),
    fromProvince(filters.province),
    fromAgency(filters.originAgency),
    inDorm(filters.dorm, cohorts.dorms),
    cohorts.scored,
  );
}

export interface StudentPage {
  students: ListedStudent[];
  /** How many students match in all, on every page. */
  matching: number;
  /** The page given: the one asked for, or the last when it is past it. */
  page: number;
}

async function countMatching(
  db: Database,
  condition: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ matching: count() })
    .from(students)
    .where(condition);
  return counted?.matching ?? 0;
}

/**
 * One page of the students that match, by name. A student is in one group
 * at most and a group has one mentor of today at most, so the mentor
 * joins add no row.
 */
async function readPage(
  db: Database,
  condition: SQL | undefined,
  page: number,
  cohorts: ListCohorts,
): Promise<ListedStudent[]> {
  return db
    .select({
      ...ROW,
      semester: students.semester,
      stage: students.stage,
      dorm: dormInSql(cohorts.dorms),
    })
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .leftJoin(mentorGroupMembers, eq(mentorGroupMembers.studentId, students.id))
    .leftJoin(mentorGroupMentors, HELD_TODAY)
    .leftJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .where(condition)
    .orderBy(asc(students.name), asc(students.nim))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
}

/**
 * One page of the students an account may see that match the filters, by
 * name. The page asked for is read together with the count; only a page
 * past the last is read again, as the last.
 */
export async function listStudents(
  db: Database,
  limit: RowLimit,
  filters: StudentListFilters,
  page: number,
  cohorts: ListCohorts,
): Promise<StudentPage> {
  const condition = found(limit, filters, cohorts);
  const [matching, rows] = await Promise.all([
    countMatching(db, condition),
    readPage(db, condition, page, cohorts),
  ]);
  const given = pageWithin(page, matching);
  if (given === page || matching === 0) {
    return { students: rows, matching, page: given };
  }
  const last = await readPage(db, condition, given, cohorts);
  return { students: last, matching, page: given };
}

/** The angkatan of the students an account may see, the newest first. */
export async function listCohortYears(
  db: Database,
  limit: RowLimit,
): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: students.cohortYear })
    .from(students)
    .where(visibleTo(limit))
    .orderBy(desc(students.cohortYear));
  return rows.map((row) => row.year);
}
