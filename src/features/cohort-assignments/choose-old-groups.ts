import { and, eq, inArray, notInArray } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignmentMembers,
  cohortAssignmentOldGroups,
} from "@/db/schema";
import { waitForOtherMentorChanges } from "@/mentoring/mentor-change-lock";
import type { Parsed } from "@/parsed";
import { STEP_ACTIONS } from "./assignment-steps";
import { addLogLine } from "./assignment-writes";
import { changeDraft, type DraftActor } from "./change-draft";
import { type GroupToRegroup, readGroupsToRegroup } from "./old-groups";
import type { OldGroupChoice, OldGroupsInput } from "./old-groups-input";
import { readPlaceableStudents } from "./placeable-students";
import { DRAFT_CHANGED, NOT_ALLOWED } from "./refusals";
import { readRegroupRounds, roundToPrepare } from "./regroup-rounds";
import { startDraft } from "./replace-draft";
import { EVERY_ROW } from "./visible-assignments";

export const GROUP_NOT_IN_FORCE = {
  ok: false,
  error:
    "Ada kelompok pilihan yang tidak berlaku lagi untuk tahapan ini. Muat ulang halaman, lalu pilih lagi.",
} as const;

export const MEETING_ALREADY_SAVED = {
  ok: false,
  error:
    "Pertemuan terakhir dengan pengasuh lama tidak boleh lebih kecil dari pertemuan yang daftar hadirnya sudah disimpan. Muat ulang halaman, lalu periksa lagi.",
} as const;

/** What stops these choices, given the groups in force of the Tahapan. */
export function choiceProblem(
  choices: readonly OldGroupChoice[],
  groups: readonly Pick<GroupToRegroup, "id" | "savedMeeting">[],
): Extract<Parsed<null>, { ok: false }> | null {
  for (const { groupId, lastMeeting } of choices) {
    const group = groups.find((one) => one.id === groupId);
    if (!group) return GROUP_NOT_IN_FORCE;
    if (lastMeeting < group.savedMeeting) return MEETING_ALREADY_SAVED;
  }
  return null;
}

async function writeChoices(
  tx: Database,
  assignmentId: string,
  choices: OldGroupChoice[],
): Promise<void> {
  await tx
    .delete(cohortAssignmentOldGroups)
    .where(eq(cohortAssignmentOldGroups.assignmentId, assignmentId));
  if (choices.length === 0) return;
  await tx
    .insert(cohortAssignmentOldGroups)
    .values(choices.map((choice) => ({ assignmentId, ...choice })));
}

/**
 * Takes out of the draft the students it may not hold any more: the
 * members of a group that is no longer chosen. Without a chosen group it
 * holds nobody, also none of those who wait for a group.
 */
async function dropNotAllowed(
  tx: Database,
  assignmentId: string,
  input: OldGroupsInput,
): Promise<void> {
  const { allowed } =
    input.choices.length === 0
      ? { allowed: [] }
      : await readPlaceableStudents(tx, EVERY_ROW, input);
  const groupsOfDraft = tx
    .select({ id: cohortAssignmentGroups.id })
    .from(cohortAssignmentGroups)
    .where(eq(cohortAssignmentGroups.assignmentId, assignmentId));
  await tx.delete(cohortAssignmentMembers).where(
    and(
      inArray(cohortAssignmentMembers.groupId, groupsOfDraft),
      notInArray(
        cohortAssignmentMembers.studentId,
        allowed.map((student) => student.id),
      ),
    ),
  );
}

/** Starts the next regrouping of a Tahapan with these groups. */
function startRegrouping(
  db: Database,
  actor: DraftActor,
  input: OldGroupsInput,
): Promise<Parsed<null>> {
  return db.transaction(async (tx) => {
    await waitForOtherMentorChanges(tx);
    const rounds = await readRegroupRounds(tx, input);
    const isNew = rounds.every((one) => one.round !== input.round);
    if (!isNew || roundToPrepare(rounds) !== input.round) return DRAFT_CHANGED;
    const groups = await readGroupsToRegroup(tx, EVERY_ROW, input);
    const problem = choiceProblem(input.choices, groups);
    if (problem !== null) return problem;
    const assignmentId = await startDraft(tx, actor.id, input);
    if (assignmentId === null) return DRAFT_CHANGED;
    await writeChoices(tx, assignmentId, input.choices);
    await addLogLine(tx, assignmentId, actor.id, "old_groups_chosen");
    return { ok: true, value: null };
  });
}

/**
 * "Simpan pilihan" of "Rombak kelompok": which groups in force a
 * regrouping forms anew, each with its last meeting with the old mentor.
 * The first save starts the regrouping; a later one takes the place of
 * the choice before it, and takes out of the draft the members of a group
 * that is no longer chosen. A later save without any group sets the
 * regrouping aside. The groups themselves go on as they are.
 * It waits for a cancel of another regrouping, which makes that one a
 * draft again: a Tahapan has one at most that ticks groups.
 * Refused for a role that may not prepare a penetapan, for a fixed
 * regrouping, for a group that is not in force in the Tahapan, and for a
 * meeting before the last one whose list is saved.
 */
export async function chooseOldGroups(
  db: Database,
  actor: DraftActor,
  input: OldGroupsInput,
): Promise<Parsed<null>> {
  if (!may(actor.roles, STEP_ACTIONS.form)) return NOT_ALLOWED;
  if (input.version === 0) return startRegrouping(db, actor, input);
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      await waitForOtherMentorChanges(tx);
      const rounds = await readRegroupRounds(tx, input);
      const isNext = roundToPrepare(rounds) === input.round;
      if (input.choices.length > 0 && !isNext) return DRAFT_CHANGED;
      const groups = await readGroupsToRegroup(tx, EVERY_ROW, input);
      const problem = choiceProblem(input.choices, groups);
      if (problem !== null) return problem;
      await writeChoices(tx, stored.id, input.choices);
      await dropNotAllowed(tx, stored.id, input);
      return { ok: true, value: null };
    },
    "old_groups_chosen",
  );
}
