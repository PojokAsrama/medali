import { and, asc, eq, exists, sql } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import { NOT_ENDED } from "@/mentoring/group-in-force";
import type { AssignmentKey } from "./assignment-key";
import { isAssignmentOf } from "./assignment-writes";
import { inProgramsOf } from "./visible-assignments";
import {
  readWaitingStudents,
  WAITING_STUDENT,
  type WaitingStudent,
} from "./waiting-students";

/** The students the draft of a penetapan or a regrouping is about. */
export interface PlaceableStudents {
  /** Those who may be put in a group of the draft. */
  allowed: WaitingStudent[];
  /** Those who must be in one before it is fixed, all of them allowed. */
  needed: WaitingStudent[];
}

/** The Aktif members of the groups a regrouping forms anew, by NIM. */
function readMembersToRegroup(
  db: Database,
  limit: RowLimit,
  key: AssignmentKey,
): Promise<WaitingStudent[]> {
  const inChosenGroup = exists(
    db
      .select({ one: sql`1` })
      .from(mentorGroupMembers)
      .innerJoin(
        mentorGroups,
        and(eq(mentorGroups.id, mentorGroupMembers.groupId), NOT_ENDED),
      )
      .innerJoin(
        cohortAssignmentOldGroups,
        eq(cohortAssignmentOldGroups.groupId, mentorGroups.id),
      )
      .innerJoin(
        cohortAssignments,
        eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
      )
      .where(
        and(eq(mentorGroupMembers.studentId, students.id), isAssignmentOf(key)),
      ),
  );
  return db
    .select(WAITING_STUDENT)
    .from(students)
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .where(
      and(
        inChosenGroup,
        ACTIVE_MEMBER,
        inProgramsOf(limit, students.studyProgramId),
      ),
    )
    .orderBy(asc(students.nim));
}

/**
 * The students the draft a key names is about. A penetapan is about those
 * of its Tahapan who wait for a group, and needs them all. A regrouping
 * needs the Aktif members of the groups it forms anew, and may take those
 * who wait for a group as well.
 */
export async function readPlaceableStudents(
  db: Database,
  limit: RowLimit,
  key: AssignmentKey,
): Promise<PlaceableStudents> {
  if (key.round === 0) {
    const waiting = await readWaitingStudents(db, limit, key.stage);
    return { allowed: waiting, needed: waiting };
  }
  const [waiting, members] = await Promise.all([
    readWaitingStudents(db, limit, key.stage),
    readMembersToRegroup(db, limit, key),
  ]);
  return { allowed: [...waiting, ...members], needed: members };
}
