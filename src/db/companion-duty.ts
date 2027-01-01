import { and, asc, eq, inArray } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { DormId } from "@/dorms/dorms";
import { dormOf, type ResidentFacts } from "@/dorms/resident-rule";
import {
  companionDormOf,
  hasCompanions,
} from "@/features/dorm/companion-dorms";
import type { Database } from "./connect";
import { endKapingMemberships } from "./kaping-membership-end";
import { dormCompanions, students } from "./schema";

/*
 * Kept here because two areas end a duty: the dorm, and the student data
 * when a student changes so that they can no longer be kakak pendamping.
 */

/**
 * Holds students from being removed or named again until the transaction
 * ends. Taken before the row of a kakak pendamping wherever a team of
 * Kaping is then written, which needs the student too: what restarts a
 * duty holds the student first, so no two wait for each other.
 */
export async function holdStudentKeys(
  tx: Database,
  studentIds: readonly string[],
): Promise<void> {
  await tx
    .select({ id: students.id })
    .from(students)
    .where(inArray(students.id, [...studentIds]))
    .orderBy(asc(students.id))
    .for("key share");
}

/** What the rule needs to know of the student of a kakak pendamping. */
export type DutyFacts = ResidentFacts & { deletedAt: Date | null };

/** Why a student cannot be kakak pendamping of a dorm. */
export type DutyBar =
  | "removed"
  | "not_active"
  | "lives_with_companions"
  | "wrong_dorm";

/**
 * Why a student cannot be, or go on being, kakak pendamping of a dorm in
 * their own Tahapan, null while no academic period runs, or null when
 * they can: the one rule that ends a duty and
 * that refuses to start one again. A resident of a dorm that has kakak
 * pendamping cannot be one. A resident of Wismantara can. The dorm they
 * live in is that of the usual rule, as if they were no kakak pendamping.
 */
export function dutyBar(
  student: DutyFacts,
  dorm: DormId,
  stage: number | null,
): DutyBar | null {
  if (student.deletedAt !== null) return "removed";
  if (student.status !== "active") return "not_active";
  const home = dormOf(student, stage, null, null);
  if (home !== null && hasCompanions(home)) return "lives_with_companions";
  if (dorm !== companionDormOf(student.sex)) return "wrong_dorm";
  return null;
}

/**
 * A student's own Tahapan as the dorm rule reads it on a day, today when
 * none is given: null while no academic period runs.
 */
export async function dutyStageOn(
  db: Database,
  stage: number,
  day?: string,
): Promise<number | null> {
  const period = await readRunningPeriod(db, day);
  return period ? stage : null;
}

/**
 * Ends the duty of a kakak pendamping: Tidak aktif, and out of their room.
 * It stays ended until someone starts it again. Nothing happens for a
 * student who is not an active kakak pendamping.
 */
export async function endCompanionDuty(
  db: Database,
  studentId: string,
): Promise<void> {
  await endCompanionDuties(db, [studentId]);
}

/**
 * The active duties of these students, with what the rule needs to know
 * of each student, in one read.
 */
async function readActiveDuties(db: Database, studentIds: readonly string[]) {
  return db
    .select({
      studentId: dormCompanions.studentId,
      dorm: dormCompanions.dorm,
      status: students.status,
      entryPath: students.entryPath,
      sex: students.sex,
      isInternational: students.isInternational,
      isSeedling: students.isSeedling,
      stage: students.stage,
      deletedAt: students.deletedAt,
    })
    .from(dormCompanions)
    .innerJoin(students, eq(students.id, dormCompanions.studentId))
    .where(
      and(
        inArray(dormCompanions.studentId, [...studentIds]),
        eq(dormCompanions.isActive, true),
      ),
    );
}

/**
 * Ends the duties of these kakak pendamping at once, as
 * `endCompanionDuty`, and takes them out of the teams of Kaping from the
 * next day on.
 */
async function endCompanionDuties(
  db: Database,
  studentIds: readonly string[],
): Promise<void> {
  if (studentIds.length === 0) return;
  // Held in one order, so two changes of many at once do not block each other.
  await holdStudentKeys(db, studentIds);
  await db
    .select({ studentId: dormCompanions.studentId })
    .from(dormCompanions)
    .where(inArray(dormCompanions.studentId, [...studentIds]))
    .orderBy(asc(dormCompanions.studentId))
    .for("update");
  const ended = await db
    .update(dormCompanions)
    .set({ isActive: false, roomId: null })
    .where(
      and(
        inArray(dormCompanions.studentId, [...studentIds]),
        eq(dormCompanions.isActive, true),
      ),
    )
    .returning({ studentId: dormCompanions.studentId });
  await endKapingMemberships(
    db,
    ended.map(({ studentId }) => studentId),
    campusDay(),
  );
}

/**
 * Ends the duty of each active kakak pendamping among these students whose
 * data no longer fits it, as `settleCompanionDuty` does for one, in a few
 * requests whatever their number.
 */
export async function settleCompanionDuties(
  db: Database,
  studentIds: readonly string[],
  day: string = campusDay(),
): Promise<void> {
  if (studentIds.length === 0) return;
  const duties = await readActiveDuties(db, studentIds);
  if (duties.length === 0) return;
  const period = await readRunningPeriod(db, day);
  const ending = duties.filter((duty) => {
    return dutyBar(duty, duty.dorm, period ? duty.stage : null) !== null;
  });
  await endCompanionDuties(
    db,
    ending.map(({ studentId }) => studentId),
  );
}

/**
 * Ends the duty of an active kakak pendamping whose student data no longer
 * fits it: the student is removed or not active, lives in Dana Rakca or
 * Cipta Bakti on the day, today when none is given, or is not of the
 * jenis kelamin of the dorm they serve. Called after every change to a
 * student, so nobody is kakak pendamping and resident of those two at
 * once.
 */
export async function settleCompanionDuty(
  db: Database,
  studentId: string,
  day?: string,
): Promise<void> {
  await settleCompanionDuties(db, [studentId], day);
}
