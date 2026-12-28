import { and, asc, inArray, isNull, sql } from "drizzle-orm";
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
 * The groups are held first, in the order of their ids as "Batalkan
 * penetapan" holds them, and their members counted after: a student put
 * in one of them at the same moment is either counted, or waits and
 * then finds the group ended. The caller holds them before it touches
 * any member, as `holdGroups` does.
 */
async function endEmptyGroups(
  tx: Database,
  groupIds: string[],
  by: string | null,
): Promise<void> {
  const held = await tx
    .select({ id: mentorGroups.id })
    .from(mentorGroups)
    .where(
      and(inArray(mentorGroups.id, groupIds), isNull(mentorGroups.endedAt)),
    )
    .orderBy(asc(mentorGroups.id))
    .for("no key update");
  if (held.length === 0) return;
  const heldIds = held.map((group) => group.id);
  const withMembers = await tx
    .selectDistinct({ id: mentorGroupMembers.groupId })
    .from(mentorGroupMembers)
    .where(inArray(mentorGroupMembers.groupId, heldIds));
  const kept = new Set(withMembers.map((group) => group.id));
  const empty = heldIds.filter((id) => !kept.has(id));
  if (empty.length === 0) return;
  await tx
    .update(mentorGroups)
    .set({ endedAt: WRITTEN_NOW, endedBy: by })
    .where(inArray(mentorGroups.id, empty));
  await cancelWaitingReplacementsOf(tx, empty, by);
}

/**
 * Holds these groups until the save ends, in the order of their ids, as
 * every save that ends a group or takes members out of one does: a save
 * holds the groups before the members, so two of them never wait for
 * each other.
 */
export async function holdGroups(
  tx: Database,
  groupIds: string[],
): Promise<void> {
  if (groupIds.length === 0) return;
  await tx
    .select({ id: mentorGroups.id })
    .from(mentorGroups)
    .where(inArray(mentorGroups.id, groupIds))
    .orderBy(asc(mentorGroups.id))
    .for("no key update");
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
  const toLeave = await tx
    .selectDistinct({ id: mentorGroupMembers.groupId })
    .from(mentorGroupMembers)
    .where(inGroupOfOtherStage(studentIds));
  if (toLeave.length === 0) return;
  await holdGroups(
    tx,
    toLeave.map((group) => group.id),
  );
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
