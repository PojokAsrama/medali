import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { countedMarks } from "@/mentoring/counted-marks";
import type { AttendanceMark } from "@/mentoring/meeting-ids";
import { type MarkTally, NO_MARKS } from "./attendance-score";

/**
 * The marks of each student on the saved meeting lists of a period, as a
 * table to join: one row for a student who is on a list, whatever group
 * the list is of. A meeting exists only once its list is saved, so a
 * meeting with no list gives nobody a mark. After a
 * regrouping a student counts once for each meeting: see `countedMarks`.
 */
export function markTallies(db: Database, periodId: string) {
  const marks = countedMarks(db, periodId);
  const countOf = (mark: AttendanceMark) =>
    sql<number>`count(*) filter (where ${marks.mark} = ${mark})::int`;
  return db
    .select({
      studentId: marks.studentId,
      present: countOf("present").as("present"),
      excused: countOf("excused").as("excused"),
      sick: countOf("sick").as("sick"),
      absent: countOf("absent").as("absent"),
    })
    .from(marks)
    .groupBy(marks.studentId)
    .as("mark_tallies");
}

/** The marks of one student on the saved meeting lists of a period. */
export async function readOwnMarks(
  db: Database,
  studentId: string,
  periodId: string,
): Promise<MarkTally> {
  const tallies = markTallies(db, periodId);
  const [own] = await db
    .select({
      present: tallies.present,
      excused: tallies.excused,
      sick: tallies.sick,
      absent: tallies.absent,
    })
    .from(tallies)
    .where(eq(tallies.studentId, studentId));
  return own ?? NO_MARKS;
}
