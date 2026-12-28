import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
} from "@/db/schema";

/** Made-up regroupings for the checks of every area that reads them. */

export interface TestRegroup {
  periodId: string;
  /** 1 when none is given. */
  round?: number;
  /** The day it was fixed. */
  day: string;
  by: string;
  /** The groups it forms anew, each with its last meeting. */
  old: Record<string, number>;
  /** The groups in force it formed. */
  formed: string[];
}

/**
 * Fixes a regrouping of Penanaman as "Tetapkan" leaves it: the old groups
 * ended with their members kept. The students are put in the formed groups
 * by the check itself, once this has taken them out. Gives its id.
 */
export async function fixTestRegroup(
  db: Database,
  { periodId, round = 1, day, by, old, formed }: TestRegroup,
): Promise<string> {
  const [made] = await db
    .insert(cohortAssignments)
    .values({
      stage: 1,
      periodId,
      round,
      status: "fixed",
      reason: "Uji perombakan",
      decreeNumber: "KEP-UJI",
      effectiveOn: day,
      targetSize: 30,
      method: "by_class",
      savedAt: new Date(),
      savedBy: by,
    })
    .returning({ id: cohortAssignments.id });
  if (!made) throw new Error("The regrouping was not added.");
  const oldIds = Object.keys(old);
  await db.insert(cohortAssignmentOldGroups).values(
    oldIds.map((groupId) => ({
      assignmentId: made.id,
      groupId,
      lastMeeting: old[groupId] ?? 0,
    })),
  );
  const members = await db
    .delete(mentorGroupMembers)
    .where(inArray(mentorGroupMembers.groupId, oldIds))
    .returning();
  if (members.length > 0) {
    await db
      .insert(mentorGroupPastMembers)
      .values(members.map((one) => ({ ...one, regroupedIn: made.id })));
  }
  await db
    .update(mentorGroups)
    .set({ endedAt: new Date(), endedBy: by })
    .where(inArray(mentorGroups.id, oldIds));
  if (formed.length > 0) {
    await db
      .update(mentorGroups)
      .set({ formedIn: made.id })
      .where(inArray(mentorGroups.id, formed));
  }
  return made.id;
}

/**
 * Cancels it as "Batalkan perombakan" does: the formed groups are ended
 * and every student goes back to the old group.
 */
export async function cancelTestRegroup(
  db: Database,
  id: string,
  by: string,
): Promise<void> {
  await db
    .update(cohortAssignments)
    .set({ status: "cancelled" })
    .where(eq(cohortAssignments.id, id));
  const formed = await db
    .update(mentorGroups)
    .set({ endedAt: new Date(), endedBy: by })
    .where(eq(mentorGroups.formedIn, id))
    .returning({ id: mentorGroups.id });
  const formedIds = formed.map((group) => group.id);
  const left = await db
    .delete(mentorGroupMembers)
    .where(inArray(mentorGroupMembers.groupId, formedIds))
    .returning();
  if (left.length > 0) await db.insert(mentorGroupPastMembers).values(left);
  const back = await db
    .delete(mentorGroupPastMembers)
    .where(and(eq(mentorGroupPastMembers.regroupedIn, id)))
    .returning();
  if (back.length === 0) return;
  await db
    .update(mentorGroups)
    .set({ endedAt: null, endedBy: null })
    .where(
      inArray(
        mentorGroups.id,
        back.map((one) => one.groupId),
      ),
    );
  await db
    .insert(mentorGroupMembers)
    .values(back.map(({ groupId, studentId }) => ({ groupId, studentId })));
}
