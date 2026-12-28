import { and, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroups,
  studyPrograms,
} from "@/db/schema";
import { groupName } from "@/ui/group-code";
import type { AssignmentKey } from "./assignment-key";
import { isAssignmentOf } from "./assignment-writes";
import type { DraftGroup } from "./stored-assignment";

/** A group the regrouping of a key forms anew. A penetapan has none. */
function isRegrouped(key: AssignmentKey) {
  return sql`exists (
    select 1 from ${cohortAssignmentOldGroups}
    inner join ${cohortAssignments}
      on ${cohortAssignments.id} = ${cohortAssignmentOldGroups.assignmentId}
    where ${cohortAssignmentOldGroups.groupId} = ${mentorGroups.id}
      and ${isAssignmentOf(key)}
  )`;
}

/**
 * The names the groups in force of a Tahapan are shown by, without those
 * a regrouping forms anew: a new group may take their name.
 */
async function readLiveNames(
  db: Database,
  key: AssignmentKey,
): Promise<string[]> {
  const rows = await db
    .select({
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
    })
    .from(mentorGroups)
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .where(
      and(
        eq(mentorGroups.stage, key.stage),
        isNull(mentorGroups.endedAt),
        sql`not ${isRegrouped(key)}`,
      ),
    );
  return rows.map(groupName);
}

/**
 * The names a group of the draft of a Tahapan may not be given: those the
 * other groups of the draft are shown by, and those of the groups in
 * force of the Tahapan that go on.
 */
export async function readTakenNames(
  db: Database,
  key: AssignmentKey,
  groups: DraftGroup[],
  exceptGroupId: string | null = null,
): Promise<string[]> {
  const others = groups.filter((group) => group.id !== exceptGroupId);
  const live = await readLiveNames(db, key);
  return [...others.map(groupName), ...live];
}
