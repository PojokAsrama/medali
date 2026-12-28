import { and, asc, eq, inArray, isNull, notExists, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accountRoles,
  accounts,
  cohortAssignmentGroups,
  cohortAssignmentOldGroups,
  mentorGroupMembers,
  mentorGroupMentors,
  mentorGroupPastMembers,
  mentorGroups,
  students,
  studyPrograms,
} from "@/db/schema";
import { holdGroups } from "@/mentoring/leave-other-stage-groups";
import { waitForOtherMentorChanges } from "@/mentoring/mentor-change-lock";
import type { Parsed } from "@/parsed";
import { groupName } from "@/ui/group-code";
import type { DraftKey } from "./draft-change-input";
import { endLiveGroups } from "./end-live-groups";
import { otherUnfinished, regroupedLater } from "./later-regrouping";
import { type StepActor, takeStep } from "./take-step";

/** Holds the students the regrouping moved, in the order every save does. */
async function holdMoved(tx: Database, assignmentId: string): Promise<void> {
  const moved = tx
    .select({ id: mentorGroupPastMembers.studentId })
    .from(mentorGroupPastMembers)
    .where(eq(mentorGroupPastMembers.regroupedIn, assignmentId));
  await tx
    .select({ id: students.id })
    .from(students)
    .where(inArray(students.id, moved))
    .orderBy(asc(students.id))
    .for("no key update");
}

async function readOldIds(tx: Database, assignmentId: string) {
  const rows = await tx
    .select({ id: cohortAssignmentOldGroups.groupId })
    .from(cohortAssignmentOldGroups)
    .where(eq(cohortAssignmentOldGroups.assignmentId, assignmentId));
  return rows.map((row) => row.id);
}

async function readNewIds(tx: Database, assignmentId: string) {
  const rows = await tx
    .select({ id: cohortAssignmentGroups.mentorGroupId })
    .from(cohortAssignmentGroups)
    .where(eq(cohortAssignmentGroups.assignmentId, assignmentId));
  return rows.flatMap((row) => (row.id === null ? [] : [row.id]));
}

/**
 * An old group whose mentor could not look after it again: the account
 * was removed, or is no Pengasuh any more. No account in either state is
 * ever left with a group, so the students are not put back with one.
 */
async function mentorGone(
  tx: Database,
  oldIds: string[],
): Promise<Extract<Parsed<null>, { ok: false }> | null> {
  const [found] = await tx
    .select({
      stage: mentorGroups.stage,
      entryPath: mentorGroups.entryPath,
      number: mentorGroups.number,
      name: mentorGroups.name,
      programCode: studyPrograms.code,
      deletedAt: accounts.deletedAt,
    })
    .from(mentorGroupMentors)
    .innerJoin(mentorGroups, eq(mentorGroups.id, mentorGroupMentors.groupId))
    .innerJoin(studyPrograms, eq(studyPrograms.id, mentorGroups.studyProgramId))
    .innerJoin(accounts, eq(accounts.id, mentorGroupMentors.mentorId))
    .leftJoin(
      accountRoles,
      and(
        eq(accountRoles.accountId, accounts.id),
        eq(accountRoles.role, "mentor"),
      ),
    )
    .where(
      and(
        inArray(mentorGroups.id, oldIds),
        isNull(mentorGroupMentors.endsOn),
        sql`(${accounts.deletedAt} is not null or ${accountRoles.accountId} is null)`,
      ),
    )
    .limit(1);
  if (!found) return null;
  const { deletedAt, ...group } = found;
  const why =
    deletedAt === null ? "tidak lagi berperan Pengasuh" : "sudah dihapus";
  return {
    ok: false,
    error: `Akun pengasuh lama ${groupName(group)} ${why}, sehingga kelompok itu tidak bisa berlaku lagi. Buat perombakan baru untuk memindahkan mahasiswanya ke kelompok lain.`,
  };
}

/**
 * Holds the accounts of the old mentors, so none is removed or loses the
 * Pengasuh role between the look at them and the end of the cancel.
 */
async function holdOldMentors(tx: Database, oldIds: string[]): Promise<void> {
  const mentors = tx
    .select({ id: mentorGroupMentors.mentorId })
    .from(mentorGroupMentors)
    .where(
      and(
        inArray(mentorGroupMentors.groupId, oldIds),
        isNull(mentorGroupMentors.endsOn),
      ),
    );
  await tx
    .select({ id: accounts.id })
    .from(accounts)
    .where(inArray(accounts.id, mentors))
    .orderBy(asc(accounts.id))
    .for("share");
}

/**
 * The students who go back to their old group: every one the regrouping
 * moved, but one who was removed, is in another Tahapan now, or was put
 * in another group in the meantime.
 */
function readReturning(tx: Database, assignmentId: string) {
  return tx
    .select({
      studentId: mentorGroupPastMembers.studentId,
      groupId: mentorGroupPastMembers.groupId,
    })
    .from(mentorGroupPastMembers)
    .innerJoin(students, eq(students.id, mentorGroupPastMembers.studentId))
    .innerJoin(
      mentorGroups,
      eq(mentorGroups.id, mentorGroupPastMembers.groupId),
    )
    .where(
      and(
        eq(mentorGroupPastMembers.regroupedIn, assignmentId),
        isNull(students.deletedAt),
        eq(students.stage, mentorGroups.stage),
        notExists(
          tx
            .select({ one: sql`1` })
            .from(mentorGroupMembers)
            .where(eq(mentorGroupMembers.studentId, students.id)),
        ),
      ),
    );
}

/**
 * Puts the old groups in force again with the students who go back to
 * them. One that nobody goes back to stays as it is. A student who does
 * not go back is a past member as if they had left in another way.
 */
async function restoreOldGroups(
  tx: Database,
  assignmentId: string,
): Promise<void> {
  const returning = await readReturning(tx, assignmentId);
  if (returning.length > 0) {
    const groupIds = [...new Set(returning.map((one) => one.groupId))];
    await tx
      .update(mentorGroups)
      .set({ endedAt: null, endedBy: null })
      .where(inArray(mentorGroups.id, groupIds));
    await tx.insert(mentorGroupMembers).values(returning);
    await tx.delete(mentorGroupPastMembers).where(
      and(
        eq(mentorGroupPastMembers.regroupedIn, assignmentId),
        inArray(
          mentorGroupPastMembers.studentId,
          returning.map((one) => one.studentId),
        ),
      ),
    );
  }
  await tx
    .update(mentorGroupPastMembers)
    .set({ regroupedIn: null })
    .where(eq(mentorGroupPastMembers.regroupedIn, assignmentId));
}

/**
 * "Batalkan perombakan": the students go back to their old group and
 * mentor, and those who had none to none, in one transaction. The new
 * groups stay as a draft, as `endLiveGroups` keeps them, to be changed
 * and fixed again. What was filled in for them stays stored.
 *
 * Refused for any role but one that may fix, while a later regrouping of
 * the new groups is in force, while another regrouping of the Tahapan is
 * not fixed yet, and when the mentor of an old group is gone. Everything is held before it is read, in the order
 * `fixRegrouping` holds it.
 */
export function cancelRegrouping(
  db: Database,
  actor: StepActor,
  key: DraftKey,
): Promise<Parsed<null>> {
  return takeStep(db, actor, key, "cancel", async (tx, stored) => {
    await holdMoved(tx, stored.id);
    const oldIds = await readOldIds(tx, stored.id);
    const newIds = await readNewIds(tx, stored.id);
    await holdGroups(tx, [...oldIds, ...newIds]);
    await waitForOtherMentorChanges(tx);
    await holdOldMentors(tx, oldIds);
    const refused =
      (await regroupedLater(tx, newIds)) ??
      (await otherUnfinished(tx, key)) ??
      (await mentorGone(tx, oldIds));
    if (refused !== null) return refused;

    await endLiveGroups(tx, stored.id, actor.id);
    await restoreOldGroups(tx, stored.id);
    return { ok: true, value: null };
  });
}
