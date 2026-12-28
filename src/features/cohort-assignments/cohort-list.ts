import { and, count, eq, isNull } from "drizzle-orm";
import type { RowLimit } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignments,
  students,
} from "@/db/schema";
import {
  type AssignmentFacts,
  type ListedStage,
  stageRows,
  type WaitingStage,
} from "./cohort-rows";
import { membersToday } from "./members-today";
import { inProgramsOf } from "./visible-assignments";
import { WAITS_FOR_GROUP } from "./waiting-students";

function readWaitingStages(
  db: Database,
  limit: RowLimit,
): Promise<WaitingStage[]> {
  return db
    .select({ stage: students.stage, students: count() })
    .from(students)
    .where(and(WAITS_FOR_GROUP, inProgramsOf(limit, students.studyProgramId)))
    .groupBy(students.stage);
}

/**
 * Every penetapan of the period with how many students the groups an
 * account with this limit may see hold today: see `membersToday`. Only a
 * member who counts in "Mahasiswa aktif" is counted: Aktif and not
 * removed.
 */
async function readAssignmentFacts(
  db: Database,
  limit: RowLimit,
  periodId: string,
): Promise<AssignmentFacts[]> {
  const seenGroup = and(
    eq(cohortAssignmentGroups.assignmentId, cohortAssignments.id),
    inProgramsOf(limit, cohortAssignmentGroups.studyProgramId),
  );
  const today = membersToday(db);
  const countedMember = and(
    eq(students.id, today.studentId),
    eq(students.status, "active"),
    isNull(students.deletedAt),
  );
  const rows = await db
    .select({
      stage: cohortAssignments.stage,
      status: cohortAssignments.status,
      members: count(students.id),
    })
    .from(cohortAssignments)
    .leftJoin(cohortAssignmentGroups, seenGroup)
    .leftJoin(today, eq(today.groupId, cohortAssignmentGroups.id))
    .leftJoin(students, countedMember)
    .where(
      and(
        eq(cohortAssignments.periodId, periodId),
        eq(cohortAssignments.round, 0),
      ),
    )
    .groupBy(cohortAssignments.id);
  return rows.map(({ stage, ...row }) => {
    if (stage === null)
      throw new Error("A penetapan of a period has no Tahapan.");
    return { ...row, stage };
  });
}

/**
 * The "Tahapan" list of the running period for an account with this
 * limit: see `stageRows`. The limit is applied where the rows are read,
 * so an account held to its study programs is given the numbers of those
 * programs only.
 */
export async function listStages(
  db: Database,
  limit: RowLimit,
  periodId: string,
): Promise<ListedStage[]> {
  const [waiting, assignments] = await Promise.all([
    readWaitingStages(db, limit),
    readAssignmentFacts(db, limit, periodId),
  ]);
  return stageRows(waiting, assignments);
}
