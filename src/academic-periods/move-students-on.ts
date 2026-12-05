import { and, asc, eq, inArray, isNull, lt, lte } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { academicPeriods, students } from "@/db/schema";
import { campusDay } from "./campus-day";
import { movedOn, type PlaceInStage } from "./entered-semester";

/** The periods that have begun by a day and have not moved the students on. */
function notMovedOnBy(day: string) {
  return and(
    isNull(academicPeriods.studentsMovedOnAt),
    lte(academicPeriods.startsOn, day),
  );
}

async function hasPeriodToMoveOn(db: Database, day: string): Promise<boolean> {
  const [found] = await db
    .select({ id: academicPeriods.id })
    .from(academicPeriods)
    .where(notMovedOnBy(day))
    .limit(1);
  return found !== undefined;
}

/**
 * Holds the periods that have begun and have not moved the students on,
 * until the transaction ends. Of two requests at the same moment the
 * second waits here, then finds them marked and holds none.
 */
function lockPeriodsToMoveOn(tx: Database, day: string) {
  return tx
    .select({ id: academicPeriods.id, startsOn: academicPeriods.startsOn })
    .from(academicPeriods)
    .where(notMovedOnBy(day))
    .orderBy(asc(academicPeriods.startsOn))
    .for("update");
}

/** How many of the periods that begin on these days began after `setOn`. */
export function periodsBegunSince(
  periodStarts: readonly string[],
  setOn: string,
): number {
  return periodStarts.filter((start) => start > setOn).length;
}

/**
 * The Aktif students whose values were set before the last of these
 * periods began, held until the transaction ends so a change made by hand
 * at the same moment is not lost: only they can move on.
 */
function readAktifSetBefore(tx: Database, lastStart: string) {
  return tx
    .select({
      id: students.id,
      semester: students.semester,
      stage: students.stage,
      semesterInStage: students.semesterInStage,
      semesterSetOn: students.semesterSetOn,
    })
    .from(students)
    .where(
      and(eq(students.status, "active"), lt(students.semesterSetOn, lastStart)),
    )
    .for("no key update");
}

/** The students to move, put together by the place they move on to. */
async function placesToMoveTo(
  tx: Database,
  periodStarts: readonly string[],
): Promise<Map<string, { place: PlaceInStage; ids: string[] }>> {
  const lastStart = periodStarts.at(-1);
  const byPlace = new Map<string, { place: PlaceInStage; ids: string[] }>();
  if (lastStart === undefined) return byPlace;
  for (const student of await readAktifSetBefore(tx, lastStart)) {
    const steps = periodsBegunSince(periodStarts, student.semesterSetOn);
    const place = movedOn(student, steps);
    const key = `${place.semester}-${place.stage}-${place.semesterInStage}`;
    const group = byPlace.get(key) ?? { place, ids: [] };
    group.ids.push(student.id);
    byPlace.set(key, group);
  }
  return byPlace;
}

/**
 * Moves the Aktif students on once for each academic period that has
 * begun by the day on campus, if it has not moved them on yet: one
 * semester for each period that began after their values were set, and
 * the day they were moved becomes the day they were set. A student who is
 * not Aktif does not move. Each period is marked, so it never moves anyone
 * again, even when its days are changed afterwards.
 *
 * Called before anything is shown to someone who is signed in, so the
 * students move on by themselves the first time the app is used in a new
 * period. Most of the time it is one small read that finds nothing.
 */
export async function moveStudentsOn(
  db: Database,
  day: string = campusDay(),
): Promise<void> {
  if (!(await hasPeriodToMoveOn(db, day))) return;
  await db.transaction(async (tx) => {
    const periods = await lockPeriodsToMoveOn(tx, day);
    if (periods.length === 0) return;
    const starts = periods.map((period) => period.startsOn);
    for (const { place, ids } of (await placesToMoveTo(tx, starts)).values()) {
      await tx
        .update(students)
        .set({ ...place, semesterSetOn: day })
        .where(inArray(students.id, ids));
    }
    await tx
      .update(academicPeriods)
      .set({ studentsMovedOnAt: new Date() })
      .where(
        inArray(
          academicPeriods.id,
          periods.map((period) => period.id),
        ),
      );
  });
}
