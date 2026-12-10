import { and, count, eq, inArray, ne, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  dormAttendanceChanges,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormFloorAttendances,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import type { CountMarks } from "./count-ids";
import { loggedMarks } from "./count-marks";
import type { StoredCount } from "./count-store";
import type { KeptFloor } from "./floor-attendance-view";

/** How a floor is kept in a count, or null when it is not filled yet. */
export async function readKeptFloor(
  db: Database,
  countId: string | null,
  floor: CommandedFloor,
): Promise<KeptFloor | null> {
  if (countId === null) return null;
  const [kept] = await db
    .select({
      version: dormFloorAttendances.version,
      savedAt: dormFloorAttendances.savedAt,
      savedBy: accounts.name,
    })
    .from(dormFloorAttendances)
    .innerJoin(accounts, eq(accounts.id, dormFloorAttendances.savedBy))
    .where(
      and(
        eq(dormFloorAttendances.countId, countId),
        eq(dormFloorAttendances.dorm, floor.dorm),
        eq(dormFloorAttendances.floor, floor.floor),
      ),
    );
  return kept ?? null;
}

/**
 * Makes the count of the activity on the day an announced one saved now
 * by the actor, adding it when there is none. Gives its key.
 */
async function putCount(
  tx: Database,
  actorId: string,
  where: { activityId: string; day: string },
  kept: StoredCount | null,
): Promise<string> {
  const saved = {
    savedBy: actorId,
    savedAt: WRITTEN_NOW,
    announcedBy: actorId,
    announcedAt: WRITTEN_NOW,
  };
  if (kept !== null) {
    await tx
      .update(dormAttendanceCounts)
      .set({ ...saved, version: kept.version + 1 })
      .where(eq(dormAttendanceCounts.id, kept.id));
    return kept.id;
  }
  const [added] = await tx
    .insert(dormAttendanceCounts)
    .values({ ...where, ...saved })
    .returning({ id: dormAttendanceCounts.id });
  if (!added) throw new Error("The count was not added.");
  return added.id;
}

async function putFloor(
  tx: Database,
  actorId: string,
  countId: string,
  floor: CommandedFloor,
  kept: KeptFloor | null,
): Promise<number> {
  const saved = { savedBy: actorId, savedAt: WRITTEN_NOW };
  if (kept === null) {
    await tx
      .insert(dormFloorAttendances)
      .values({ countId, ...floor, ...saved });
    return 1;
  }
  const version = kept.version + 1;
  await tx
    .update(dormFloorAttendances)
    .set({ ...saved, version })
    .where(
      and(
        eq(dormFloorAttendances.countId, countId),
        eq(dormFloorAttendances.dorm, floor.dorm),
        eq(dormFloorAttendances.floor, floor.floor),
      ),
    );
  return version;
}

async function putMarks(
  tx: Database,
  countId: string,
  marks: CountMarks,
): Promise<void> {
  const ids = Object.keys(marks);
  if (ids.length === 0) return;
  await tx
    .delete(dormAttendanceMarks)
    .where(
      and(
        eq(dormAttendanceMarks.countId, countId),
        inArray(dormAttendanceMarks.studentId, ids),
      ),
    );
  const rows = Object.entries(marks).map(([studentId, mark]) => ({
    countId,
    studentId,
    ...mark,
  }));
  await tx.insert(dormAttendanceMarks).values(rows);
}

/** The marks a count keeps of these residents. */
function marksOf(kept: StoredCount | null, ids: string[]): CountMarks {
  const marks: CountMarks = {};
  for (const id of ids) {
    const mark = kept?.marks[id];
    if (mark) marks[id] = mark;
  }
  return marks;
}

/** What a floor save writes. */
export interface FloorSave {
  activityId: string;
  day: string;
  floor: CommandedFloor;
  /** The marks of every resident of the floor. */
  marks: CountMarks;
}

/**
 * Keeps the marks of a floor in the announced count of the activity on
 * the day, with who saved the floor and when. A change after the floor's
 * first save adds a line to the log, with the floor's marks before and
 * after. Gives the version of the floor.
 */
export async function writeFloor(
  tx: Database,
  actorId: string,
  save: FloorSave,
  keptCount: StoredCount | null,
  keptFloor: KeptFloor | null,
): Promise<number> {
  const countId = await putCount(tx, actorId, save, keptCount);
  const version = await putFloor(tx, actorId, countId, save.floor, keptFloor);
  await putMarks(tx, countId, save.marks);
  if (keptFloor === null) return version;

  const before = marksOf(keptCount, Object.keys(save.marks));
  await tx.insert(dormAttendanceChanges).values({
    countId,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
    marksBefore: loggedMarks(before),
    marksAfter: loggedMarks(save.marks),
  });
  return version;
}

/**
 * Makes a save that may add Mandi wajib for the students wait until
 * every other such save for them in the calendar month of `day` has
 * ended, so two counts saved at the same moment cannot both pass the
 * monthly limit. Locks in one order so two saves never wait on each
 * other. Held to the end of the transaction `tx`.
 */
export async function waitForOtherGhuslWrites(
  tx: Database,
  studentIds: string[],
  day: string,
): Promise<void> {
  const month = day.slice(0, 7);
  for (const studentId of [...new Set(studentIds)].sort()) {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${studentId}), hashtext(${`ghusl:${month}`}))`,
    );
  }
}

/**
 * How many times each of the students was marked Mandi wajib in the
 * calendar month of `day`, in any count but the one of `exceptCountId`.
 * A student without one is left out.
 */
export async function readGhuslUsed(
  db: Database,
  studentIds: string[],
  day: string,
  exceptCountId: string | null,
): Promise<Map<string, number>> {
  const used = new Map<string, number>();
  if (studentIds.length === 0) return used;
  const month = day.slice(0, 7);
  const rows = await db
    .select({ studentId: dormAttendanceMarks.studentId, times: count() })
    .from(dormAttendanceMarks)
    .innerJoin(
      dormAttendanceCounts,
      eq(dormAttendanceCounts.id, dormAttendanceMarks.countId),
    )
    .where(
      and(
        inArray(dormAttendanceMarks.studentId, studentIds),
        eq(dormAttendanceMarks.reason, "ghusl"),
        sql`to_char(${dormAttendanceCounts.day}, 'YYYY-MM') = ${month}`,
        exceptCountId === null
          ? undefined
          : ne(dormAttendanceCounts.id, exceptCountId),
      ),
    )
    .groupBy(dormAttendanceMarks.studentId);
  for (const row of rows) used.set(row.studentId, row.times);
  return used;
}
