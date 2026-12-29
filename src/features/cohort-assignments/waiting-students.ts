import { and, asc, eq, sql } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  mentorGroupMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { inProgramsOf } from "./visible-assignments";

/** A student who is in a kelompok pengasuhan that is in force. */
export const IN_LIVE_GROUP = sql`exists (
  select 1 from ${mentorGroupMembers}
  inner join ${mentorGroups}
    on ${mentorGroups.id} = ${mentorGroupMembers.groupId}
  where ${mentorGroupMembers.studentId} = ${students.id}
    and ${mentorGroups.endedAt} is null
)`;

/**
 * A student a penetapan is about: Aktif, not removed, and in no group
 * that is in force. A student on Cuti or Non aktif is not placed, and one
 * who has a group already stays in it.
 */
export const WAITS_FOR_GROUP = sql`(
  ${students.status} = 'active'
  and ${students.deletedAt} is null
  and not ${IN_LIVE_GROUP}
)`;

type Student = typeof students.$inferSelect;

/** A student who waits for a group, as the tab shows and places them. */
export interface WaitingStudent
  extends Pick<
    Student,
    | "id"
    | "nim"
    | "sex"
    | "province"
    | "className"
    | "studyProgramId"
    | "entryPath"
    | "cohortYear"
  > {
  name: string;
  /** The name of the student's program studi. */
  programName: string;
  /** The code of the student's program studi, as a group code shows it. */
  programCode: string;
}

export const WAITING_STUDENT = {
  id: students.id,
  nim: students.nim,
  name: students.name,
  sex: students.sex,
  province: students.province,
  className: students.className,
  studyProgramId: students.studyProgramId,
  entryPath: students.entryPath,
  cohortYear: students.cohortYear,
  programName: studyPrograms.name,
  programCode: studyPrograms.code,
};

/**
 * The students of a Tahapan who wait for a group, among those an
 * account with this limit may see, by NIM. A student in a group already
 * stays in it when they move on to the next Tahapan, so they never wait
 * again.
 */
export function readWaitingStudents(
  db: Database,
  limit: RowLimit,
  stage: number,
): Promise<WaitingStudent[]> {
  return db
    .select(WAITING_STUDENT)
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .where(
      and(
        eq(students.stage, stage),
        WAITS_FOR_GROUP,
        inProgramsOf(limit, students.studyProgramId),
      ),
    )
    .orderBy(asc(students.nim));
}
