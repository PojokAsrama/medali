import { and, eq, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { enteredOn } from "@/academic-periods/entered-semester";
import { may } from "@/auth/access";
import { refusedWhenEmailInUse } from "@/auth/account-email";
import { rolesByAccount } from "@/auth/accounts";
import { endCompanionDuty, settleCompanionDuty } from "@/db/companion-duty";
import type { Database } from "@/db/connect";
import {
  accounts,
  mentorGroupMembers,
  roleChanges,
  students,
} from "@/db/schema";
import { settleChosenDorm } from "@/dorms/chosen-dorm";
import {
  holdGroups,
  keepLeftGroups,
} from "@/mentoring/leave-other-stage-groups";
import type { Parsed } from "@/parsed";
import { recordEmailChange } from "./account-email-change";
import { ADDED_HERE } from "./added-students";
import type { ChangeSent } from "./change-sent";
import { holdFittingGroup } from "./fitting-group";
import { type Actor, NOT_ALLOWED } from "./input-student";
import { heldGroupOf, moveFromGroup, moveToGroup } from "./move-to-group";
import type { StudentInput } from "./student-input";

export const NOT_FOUND = {
  ok: false,
  error: "Mahasiswa tidak ditemukan.",
} as const;

/** What a change made from an older record is told. */
export const STUDENT_CHANGED = {
  ok: false,
  error:
    "Data mahasiswa ini sudah diubah orang lain. Muat ulang halaman, lalu ulangi perubahan Anda.",
} as const;

/**
 * Holds the record of a student put in here until the save ends, so two
 * changes of one student never run at the same moment: the second waits,
 * and then reads the version the first one left.
 */
async function holdStudent(tx: Database, nim: string) {
  const [stored] = await tx
    .select({
      id: students.id,
      version: students.version,
      semester: students.semester,
      stage: students.stage,
      semesterInStage: students.semesterInStage,
    })
    .from(students)
    .where(and(eq(students.nim, nim), ADDED_HERE))
    // Not the stronger "update": a penetapan cancelled at the same moment
    // writes lines that point at this student, and each would wait for
    // the other until the database gives one of them up.
    .for("no key update");
  return stored;
}

/**
 * Puts the name and the address on the account of a student. A change
 * of the address is logged as the work of the account `by`, and ends
 * the sign-ins made with the old one.
 */
async function changeAccountOf(
  db: Database,
  studentId: string,
  name: string,
  email: string | null,
  by: string,
): Promise<void> {
  const [before] = await db
    .select({ id: accounts.id, email: accounts.email })
    .from(accounts)
    .where(eq(accounts.studentId, studentId));
  if (!before) throw new Error("A student put in here has no account.");
  await db
    .update(accounts)
    .set({ name, email })
    .where(eq(accounts.id, before.id));
  await recordEmailChange(db, before.id, before.email, email, by);
}

/** The group the student is in, and the one chosen, read without a hold. */
async function groupsToHold(
  tx: Database,
  studentId: string,
  sent: ChangeSent,
): Promise<string[]> {
  const [member] = await tx
    .select({ groupId: mentorGroupMembers.groupId })
    .from(mentorGroupMembers)
    .where(eq(mentorGroupMembers.studentId, studentId));
  const ids = [member?.groupId, sent.mentorGroupId];
  return [...new Set(ids.filter((id): id is string => typeof id === "string"))];
}

/** Whether the save takes the student out of their group for another Tahapan. */
function leftForOtherStage(
  stageBefore: number,
  stageAfter: number,
  groupNow: string | null,
  sent: ChangeSent,
): groupNow is string {
  return (
    stageBefore !== stageAfter &&
    groupNow !== null &&
    groupNow !== sent.mentorGroupId
  );
}

/**
 * Changes a student put in through Pengguna mahasiswa, found by NIM.
 * The NIM itself stays, and so does who put the student in, when and how.
 * The address goes on the student's account; one that another account
 * holds is refused, and nothing is changed.
 * A kakak pendamping whose changed data no longer fits the duty stops
 * being one: no longer active, living in Dana Rakca or Cipta Bakti now,
 * or not of the jenis kelamin of the dorm they serve.
 * The Semester and Tahapan are set `today`, so a student who stops being
 * Aktif stops moving on from there. Saved again as the student is in them
 * today, they keep the student's place in the tahap; a changed pair
 * counts by the rule.
 * The student leaves the group they were in for the one chosen, or for
 * none, in the same save, and the move is logged. One who leaves it for
 * another Tahapan is kept as its past member, and a group they leave
 * empty is ended, as when a new period moves them on. A group that does not
 * fit the data being saved is refused, and nothing is changed.
 * A change sent from an older version of the record is refused too: every
 * change that is saved raises the version by one. So is a change sent from
 * a form that opened before the student's group changed: a penetapan
 * fixed or cancelled moves a student without raising the version, and
 * the save would undo that move unseen.
 */
export async function changeStudent(
  db: Database,
  actor: Actor,
  student: StudentInput,
  sent: ChangeSent,
  today: string = campusDay(),
): Promise<Parsed<null>> {
  if (!may(actor.roles, "input_new_students")) return NOT_ALLOWED;
  const { nim, email, ...fields } = student;
  return refusedWhenEmailInUse(() =>
    db.transaction(async (tx) => {
      const stored = await holdStudent(tx, nim);
      if (!stored) return NOT_FOUND;
      if (stored.version !== sent.version) return STUDENT_CHANGED;
      if (stored.stage !== student.stage) {
        // Leaving the group for another Tahapan may end it: it is held
        // before the student's place in it, as "Batalkan penetapan" does.
        await holdGroups(tx, await groupsToHold(tx, stored.id, sent));
      }
      const fits = await holdFittingGroup(tx, sent.mentorGroupId, student);
      if (!fits.ok) return fits;
      const groupNow = await heldGroupOf(tx, stored.id);
      if (groupNow !== sent.openedGroupId) return STUDENT_CHANGED;
      const placed = await moveFromGroup(
        tx,
        stored.id,
        groupNow,
        sent.mentorGroupId,
        actor.id,
      );
      if (!placed) return STUDENT_CHANGED;
      const entered = enteredOn(fields, stored, today);
      await tx
        .update(students)
        .set({ ...fields, ...entered, version: stored.version + 1 })
        .where(eq(students.id, stored.id));
      if (leftForOtherStage(stored.stage, student.stage, groupNow, sent)) {
        const left = { groupId: groupNow, studentId: stored.id };
        await keepLeftGroups(tx, [left], actor.id);
      }
      await settleCompanionDuty(tx, stored.id);
      await settleChosenDorm(tx, stored.id, fields);
      await changeAccountOf(tx, stored.id, fields.name, email, actor.id);
      return { ok: true, value: null };
    }),
  );
}

async function removeAccountOf(
  db: Database,
  studentId: string,
  by: string,
  at: Date,
): Promise<void> {
  const [account] = await db
    .update(accounts)
    .set({ deletedAt: at, deletedBy: by })
    .where(and(eq(accounts.studentId, studentId), isNull(accounts.deletedAt)))
    .returning({ id: accounts.id });
  if (!account) return;
  const roles = await rolesByAccount(db, [account.id]);
  await db.insert(roleChanges).values({
    accountId: account.id,
    changedBy: by,
    action: "removed",
    rolesBefore: roles.get(account.id) ?? [],
    rolesAfter: [],
  });
}

/**
 * Marks a student put in through Pengguna mahasiswa as removed, and
 * their account with them. Nothing is erased. Gives the student's name.
 * A removed student stops being kakak pendamping, and leaves their
 * kelompok pengasuhan for good; the log keeps which group they left.
 */
export async function removeStudent(
  db: Database,
  actor: Actor,
  nim: string,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "input_new_students")) return NOT_ALLOWED;
  return db.transaction(async (tx) => {
    const at = new Date();
    const [removed] = await tx
      .update(students)
      .set({ deletedAt: at, deletedBy: actor.id })
      .where(and(eq(students.nim, nim), ADDED_HERE))
      .returning({ id: students.id, name: students.name });
    if (!removed) return NOT_FOUND;
    await endCompanionDuty(tx, removed.id);
    await removeAccountOf(tx, removed.id, actor.id, at);
    await moveToGroup(tx, removed.id, null, actor.id);
    return { ok: true, value: removed.name };
  });
}
