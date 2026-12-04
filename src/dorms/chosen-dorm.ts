import { eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormResidentChoices } from "@/db/schema";
import { DORM_SEXES, type DormId } from "./dorms";
import type { ChosenDorm, ResidentFacts } from "./resident-rule";

/*
 * Kept here because two areas use it: the dorm, where Pengelola Asrama
 * makes the choice, and the student data, where a change of status ends
 * it.
 */

/**
 * Where Pengelola Asrama decided by hand that one student lives, or null
 * without such a choice: what `dormOf` needs to know of it.
 */
export async function readChosenDorm(
  db: Database,
  studentId: string,
): Promise<ChosenDorm | null> {
  const [chosen] = await db
    .select({ dorm: dormResidentChoices.dorm })
    .from(dormResidentChoices)
    .where(eq(dormResidentChoices.studentId, studentId))
    .limit(1);
  return chosen ?? null;
}

/**
 * Ends the choice made by hand of where a student lives, so the usual rule
 * applies again, also once they are active again. Nothing happens for a
 * student without one. The log keeps what was chosen.
 */
export async function endChosenDorm(
  db: Database,
  studentId: string,
): Promise<void> {
  await db
    .delete(dormResidentChoices)
    .where(eq(dormResidentChoices.studentId, studentId));
}

/** A saved student, with what decides whether a dorm chosen fits them. */
export type ChoiceFacts = Pick<ResidentFacts, "status" | "sex"> & {
  id: string;
};

/** Whether a dorm chosen by hand, or "Non asrama" (null), fits a student. */
function choiceFits(student: ChoiceFacts, dorm: DormId | null): boolean {
  if (student.status !== "active") return false;
  return dorm === null || DORM_SEXES[dorm] === student.sex;
}

/**
 * Ends each choice made by hand that no longer fits its student as
 * saved, as `settleChosenDorm` does for one, in two requests whatever
 * their number.
 */
export async function settleChosenDorms(
  db: Database,
  saved: readonly ChoiceFacts[],
): Promise<void> {
  if (saved.length === 0) return;
  const byId = new Map(saved.map((student) => [student.id, student]));
  const chosen = await db
    .select({
      studentId: dormResidentChoices.studentId,
      dorm: dormResidentChoices.dorm,
    })
    .from(dormResidentChoices)
    .where(inArray(dormResidentChoices.studentId, [...byId.keys()]));
  const ending = chosen.filter(({ studentId, dorm }) => {
    const student = byId.get(studentId);
    return student !== undefined && !choiceFits(student, dorm);
  });
  if (ending.length === 0) return;
  await db.delete(dormResidentChoices).where(
    inArray(
      dormResidentChoices.studentId,
      ending.map(({ studentId }) => studentId),
    ),
  );
}

/**
 * Ends the choice made by hand of where a student lives once it no longer
 * fits the student as saved: their status is not Aktif, or their jenis
 * kelamin is not that of the dorm chosen. A choice of "Non asrama" fits
 * any jenis kelamin. Called after every change to a student.
 */
export async function settleChosenDorm(
  db: Database,
  studentId: string,
  student: Pick<ResidentFacts, "status" | "sex">,
): Promise<void> {
  await settleChosenDorms(db, [{ id: studentId, ...student }]);
}
