import { eq, inArray } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignmentMembers,
  cohortAssignments,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import {
  type ChangeAction,
  changeActionOf,
  STEP_ACTIONS,
  statusAfter,
} from "./assignment-steps";
import {
  type AssignmentRow,
  addLogLine,
  lockAssignment,
} from "./assignment-writes";
import type { DraftKey } from "./draft-change-input";
import { numberAfterLive, readHighestNumbers } from "./number-groups";
import {
  ALREADY_FIXED,
  DRAFT_CHANGED,
  NO_REGROUPING,
  NOT_ALLOWED,
} from "./refusals";
import { hasGroupsToRegroup } from "./regroup-rounds";

type Actor = Pick<Account, "id" | "roles">;

/** A group as a draft is formed with: who is in it, and no mentor. */
export interface GroupToSave {
  studyProgramId: number;
  entryPath: typeof cohortAssignmentGroups.$inferSelect.entryPath;
  /** From 1 within the program studi and jalur. */
  number: number;
  /** Null for a group shown by its code. */
  name: string | null;
  studentIds: string[];
}

/** Makes the groups of a draft, read in the same transaction, or refuses. */
export type MakeGroups = (tx: Database) => Promise<Parsed<GroupToSave[]>>;

/**
 * The size and method of the automatic split, which is gone. The table
 * still asks for both, so a new penetapan is given what it started with.
 */
const SPLIT_NO_LONGER_USED = { targetSize: 30, method: "balanced" } as const;

/**
 * Starts the penetapan, or the regrouping, a key names. Null when
 * another save just did.
 */
export async function startDraft(
  tx: Database,
  actorId: string,
  key: AssignmentKey,
): Promise<string | null> {
  const [started] = await tx
    .insert(cohortAssignments)
    .values({
      stage: key.stage,
      periodId: key.periodId,
      round: key.round,
      ...SPLIT_NO_LONGER_USED,
      savedAt: WRITTEN_NOW,
      savedBy: actorId,
    })
    .onConflictDoNothing()
    .returning({ id: cohortAssignments.id });
  return started?.id ?? null;
}

/**
 * What forming groups adds to "Riwayat proses". A regrouping is stored
 * before it has groups, so its first ones are not formed again.
 */
async function formingLine(
  tx: Database,
  stored: AssignmentRow | null,
): Promise<ChangeAction> {
  if (stored === null) return changeActionOf("form", null);
  const groups = await tx.$count(
    cohortAssignmentGroups,
    eq(cohortAssignmentGroups.assignmentId, stored.id),
  );
  const isFirst = stored.round > 0 && groups === 0;
  return changeActionOf("form", isFirst ? null : stored.status);
}

/** Makes a stored penetapan a draft again. */
async function restartDraft(
  tx: Database,
  actorId: string,
  stored: AssignmentRow,
): Promise<string> {
  await tx
    .update(cohortAssignments)
    .set({
      status: "draft",
      version: stored.version + 1,
      savedAt: WRITTEN_NOW,
      savedBy: actorId,
    })
    .where(eq(cohortAssignments.id, stored.id));
  return stored.id;
}

async function removeGroups(tx: Database, assignmentId: string): Promise<void> {
  const ofAssignment = tx
    .select({ id: cohortAssignmentGroups.id })
    .from(cohortAssignmentGroups)
    .where(eq(cohortAssignmentGroups.assignmentId, assignmentId));
  await tx
    .delete(cohortAssignmentMembers)
    .where(inArray(cohortAssignmentMembers.groupId, ofAssignment));
  await tx
    .delete(cohortAssignmentGroups)
    .where(eq(cohortAssignmentGroups.assignmentId, assignmentId));
}

async function addGroup(
  tx: Database,
  assignmentId: string,
  group: GroupToSave,
): Promise<void> {
  const { studentIds, ...place } = group;
  const [added] = await tx
    .insert(cohortAssignmentGroups)
    .values({ assignmentId, ...place })
    .returning({ id: cohortAssignmentGroups.id });
  if (!added) throw new Error("The group was not added.");
  if (studentIds.length === 0) return;
  const members = studentIds.map((studentId) => ({
    studentId,
    groupId: added.id,
  }));
  await tx.insert(cohortAssignmentMembers).values(members);
}

/**
 * A student who is still named by a group of another penetapan could not
 * be placed here: a student is in one such group at most. It happens to
 * a student whose Tahapan was changed after their old one was formed, or
 * who was in a draft of an earlier academic period that was never fixed,
 * and the old place is given up.
 */
export async function freeFromOtherDrafts(
  tx: Database,
  studentIds: string[],
): Promise<void> {
  if (studentIds.length === 0) return;
  await tx
    .delete(cohortAssignmentMembers)
    .where(inArray(cohortAssignmentMembers.studentId, studentIds));
}

/**
 * Forms the draft of a Tahapan anew: the groups `make` gives, numbered
 * after the groups in force, take the place of every group the draft
 * held, mentors included. Adds a line to "Riwayat proses". Refused for a
 * fixed Tahapan, for a regrouping whose old groups are not chosen yet,
 * and for a key that was shown with an older draft. Gives
 * back how many groups were formed.
 */
export async function replaceDraft(
  db: Database,
  actor: Actor,
  key: DraftKey,
  make: MakeGroups,
): Promise<Parsed<number>> {
  if (!may(actor.roles, STEP_ACTIONS.form)) return NOT_ALLOWED;
  return db.transaction(async (tx) => {
    const stored = await lockAssignment(tx, key);
    const status = stored?.status ?? null;
    if (stored === null && key.round > 0) return NO_REGROUPING;
    if (statusAfter(status, "form") === null) return ALREADY_FIXED;
    if ((stored?.version ?? 0) !== key.version) return DRAFT_CHANGED;
    if (!(await hasGroupsToRegroup(tx, key))) return NO_REGROUPING;

    const made = await make(tx);
    if (!made.ok) return made;
    const highest = await readHighestNumbers(tx, key.stage);
    const groups = numberAfterLive(made.value, highest);
    const line = await formingLine(tx, stored);

    const assignmentId = stored
      ? await restartDraft(tx, actor.id, stored)
      : await startDraft(tx, actor.id, key);
    if (assignmentId === null) return DRAFT_CHANGED;
    await removeGroups(tx, assignmentId);
    await freeFromOtherDrafts(
      tx,
      groups.flatMap((group) => group.studentIds),
    );
    for (const group of groups) await addGroup(tx, assignmentId, group);
    await addLogLine(tx, assignmentId, actor.id, line);
    return { ok: true, value: groups.length };
  });
}
