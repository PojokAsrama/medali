import { and, eq, inArray, notInArray } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  mentorGroupMembers,
  mentorGroupPastMembers,
  mentorGroups,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import { cancelWaitingReplacementsOf } from "@/mentoring/cancel-waiting-replacements";
import { holdGroups } from "@/mentoring/leave-other-stage-groups";
import { waitForOtherMentorChanges } from "@/mentoring/mentor-change-lock";
import type { Parsed } from "@/parsed";
import { readCompleteDraft } from "./complete-draft";
import { type DecreeInput, wholeRegrouping } from "./decree-input";
import { groupToStart, readWhatStops } from "./groups-to-start";
import { holdDraftStudents } from "./hold-draft-students";
import { startLiveGroups } from "./live-groups";
import {
  type ChosenGroup,
  chosenGroups,
  readGroupsToRegroup,
} from "./old-groups";
import { writeDecree } from "./save-decree";
import { type StepActor, takeStep } from "./take-step";
import { EVERY_ROW } from "./visible-assignments";

/** What "Tetapkan" is told when no chosen group is in force any more. */
export const NO_OLD_GROUP_LEFT = {
  ok: false,
  error:
    "Kelompok yang dipilih untuk dirombak tidak berlaku lagi. Pilih lagi kelompoknya di langkah 1.",
} as const;

async function holdOldGroups(
  tx: Database,
  assignmentId: string,
): Promise<void> {
  const chosen = await tx
    .select({ id: cohortAssignmentOldGroups.groupId })
    .from(cohortAssignmentOldGroups)
    .where(eq(cohortAssignmentOldGroups.assignmentId, assignmentId));
  await holdGroups(
    tx,
    chosen.map((group) => group.id),
  );
}

/**
 * Keeps the last meeting each old group really ends with, and forgets the
 * groups that are not in force any more: this regrouping does not touch
 * them, so they are no "Kelompok lama" of it.
 */
async function settleOldGroups(
  tx: Database,
  assignmentId: string,
  oldGroups: ChosenGroup[],
): Promise<void> {
  const ids = oldGroups.map((group) => group.id);
  const ofRegrouping = eq(cohortAssignmentOldGroups.assignmentId, assignmentId);
  await tx
    .delete(cohortAssignmentOldGroups)
    .where(
      and(ofRegrouping, notInArray(cohortAssignmentOldGroups.groupId, ids)),
    );
  for (const { id, lastMeeting } of oldGroups) {
    await tx
      .update(cohortAssignmentOldGroups)
      .set({ lastMeeting })
      .where(and(ofRegrouping, eq(cohortAssignmentOldGroups.groupId, id)));
  }
}

/**
 * Makes groups in force "Kelompok lama": every member of them, on Cuti
 * too, is kept as who the group held, and is free for a new group. Their
 * mentor lines stay as they are.
 */
async function leaveOldGroups(
  tx: Database,
  assignmentId: string,
  groupIds: string[],
  by: string,
): Promise<void> {
  const members = await tx
    .delete(mentorGroupMembers)
    .where(inArray(mentorGroupMembers.groupId, groupIds))
    .returning();
  if (members.length > 0) {
    await tx
      .insert(mentorGroupPastMembers)
      .values(
        members.map((member) => ({ ...member, regroupedIn: assignmentId })),
      )
      .onConflictDoUpdate({
        target: [
          mentorGroupPastMembers.groupId,
          mentorGroupPastMembers.studentId,
        ],
        set: { regroupedIn: assignmentId },
      });
  }
  await tx
    .update(mentorGroups)
    .set({ endedAt: WRITTEN_NOW, endedBy: by })
    .where(inArray(mentorGroups.id, groupIds));
  await cancelWaitingReplacementsOf(tx, groupIds, by);
}

/**
 * "Tetapkan" of a regrouping: moves every student at once, `day` on
 * campus, from the old groups to the new ones, in one transaction. The
 * old groups become "Kelompok lama", a replacement of their mentor that
 * waited for its date is cancelled, and the new groups are in force with
 * their mentors from that day.
 *
 * The students are held first, then the old groups, then the changes of
 * mentors, in the order a student save and a mentor replacement hold
 * them, so none of them ever waits for the other in a circle.
 *
 * Refused without a reason or a letter number, when none of the old
 * groups is in force any more, and for what stops a penetapan too.
 */
export function fixRegrouping(
  db: Database,
  actor: StepActor,
  input: DecreeInput,
  day: string = campusDay(),
): Promise<Parsed<null>> {
  return takeStep(db, actor, input, "fix", async (tx, stored) => {
    const decree = wholeRegrouping(input);
    if (!decree.ok) return decree;
    await holdDraftStudents(tx, stored.id);
    await holdOldGroups(tx, stored.id);
    await waitForOtherMentorChanges(tx);
    const oldGroups = chosenGroups(
      await readGroupsToRegroup(tx, EVERY_ROW, input),
    );
    if (oldGroups.length === 0) return NO_OLD_GROUP_LEFT;
    const draft = await readCompleteDraft(tx, input);
    if (!draft.ok) return draft;
    const groups = draft.value.groups.map(groupToStart);
    const stopped = await readWhatStops(tx, input, groups);
    if (stopped !== null) return { ok: false, error: stopped };

    await writeDecree(tx, stored.id, { ...decree.value, effectiveOn: day });
    await settleOldGroups(tx, stored.id, oldGroups);
    const oldIds = oldGroups.map((group) => group.id);
    await leaveOldGroups(tx, stored.id, oldIds, actor.id);
    await startLiveGroups(tx, groups, {
      stage: input.stage,
      startsOn: day,
      formedIn: stored.id,
    });
    return { ok: true, value: null };
  });
}
