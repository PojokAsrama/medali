import { and, eq, inArray, isNull, notExists, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  mentorGroupMemberChanges,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import { cancelWaitingReplacementsOf } from "./cancel-waiting-replacements";

/** The memberships of these students in a group of another Tahapan. */
function inGroupOfOtherStage(studentIds: string[]) {
  return and(
    inArray(mentorGroupMembers.studentId, studentIds),
    sql`exists (
      select 1 from ${mentorGroups}
      join ${students} on ${students.id} = ${mentorGroupMembers.studentId}
      where ${mentorGroups.id} = ${mentorGroupMembers.groupId}
      and ${mentorGroups.stage} <> ${students.stage}
    )`,
  );
}

/**
 * Ends the groups, among these, that have no member left, and cancels
 * the replacements of their mentor that wait for their start date.
 */
async function endEmptyGroups(
  tx: Database,
  groupIds: string[],
  by: string | null,
): Promise<void> {
  const ended = await tx
    .update(mentorGroups)
    .set({ endedAt: WRITTEN_NOW, endedBy: by })
    .where(
      and(
        inArray(mentorGroups.id, groupIds),
        isNull(mentorGroups.endedAt),
        notExists(
          tx
            .select({ one: sql`1` })
            .from(mentorGroupMembers)
            .where(eq(mentorGroupMembers.groupId, mentorGroups.id)),
        ),
      ),
    )
    .returning({ id: mentorGroups.id });
  await cancelWaitingReplacementsOf(
    tx,
    ended.map((group) => group.id),
    by,
  );
}

/**
 * Takes these students out of their group when it is of another Tahapan
 * than theirs now, keeps them as past members of it, and logs each move
 * as the work of the account `by`, or of nobody when the app moves them
 * itself at the start of a period. Their past scores and notes stay with
 * the group. A group left without members is ended. A student in a group
 * of their own Tahapan, or in none, is left alone.
 *
 * Call it in the transaction that changed their Tahapan.
 */
export async function leaveGroupsOfOtherStage(
  tx: Database,
  studentIds: string[],
  by: string | null,
): Promise<void> {
  if (studentIds.length === 0) return;
  const left = await tx
    .delete(mentorGroupMembers)
    .where(inGroupOfOtherStage(studentIds))
    .returning();
  if (left.length === 0) return;
  await tx.insert(mentorGroupMemberChanges).values(
    left.map((member) => ({
      studentId: member.studentId,
      groupBefore: member.groupId,
      groupAfter: null,
      changedBy: by,
    })),
  );
  await keepLeftGroups(tx, left, by);
}

/**
 * After students left their group for another Tahapan: keeps them as past
 * members of it, and ends each group left without members, as the work of
 * `by`. The move itself must be logged already.
 */
export async function keepLeftGroups(
  tx: Database,
  left: { groupId: string; studentId: string }[],
  by: string | null,
): Promise<void> {
  if (left.length === 0) return;
  await tx.insert(mentorGroupPastMembers).values(left).onConflictDoNothing();
  const groupIds = [...new Set(left.map((member) => member.groupId))];
  await endEmptyGroups(tx, groupIds, by);
}
