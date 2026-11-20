import type { Database } from "@/db/connect";
import { fixedCharacterGrades, semesterClosings } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import {
  type ClosingCounts,
  type FixedGradeValues,
  fixedCounts,
  fixedGradeOf,
} from "./fixed-grades";
import type { GradeRow } from "./grade-list";
import type { GradeScheme } from "./scheme-ids";

/** The name of the database's rule that closes a period once at most. */
export const CLOSED_ONCE_RULE = "semester_closings_once_per_period";

/**
 * How many grades go to the database in one statement. PostgreSQL takes
 * at most 65,535 values in one, and each grade holds 15.
 */
const GRADES_PER_INSERT = 1000;

/** What a closing keeps besides its grades. */
export interface ClosingHead {
  /** The key of the closing, when the screen made one for an upload. */
  id?: string;
  periodId: string;
  closedBy: string;
  scheme: GradeScheme;
  /** The name of the file of an upload of historical grades. */
  fileName?: string;
}

export interface Closing extends ClosingHead {
  rows: readonly GradeRow[];
}

function schemeColumns(scheme: GradeScheme) {
  return {
    attendanceWeight: scheme.weights.attendance,
    mentoringWeight: scheme.weights.mentoring,
    sikuWeight: scheme.weights.siku,
    skpmWeight: scheme.weights.skpm,
    aFrom: scheme.lowerLimits.A,
    bFrom: scheme.lowerLimits.B,
    cFrom: scheme.lowerLimits.C,
    dFrom: scheme.lowerLimits.D,
    passLetter: scheme.passLetter,
  };
}

/**
 * Keeps the closing of a period, which is also its line in the change log,
 * with the grades it fixes. Run inside the transaction of the closing, so
 * the whole of it is kept or none of it. The database refuses a second
 * closing of the same period by the rule named above.
 */
export async function keepFixedGrades(
  tx: Database,
  head: ClosingHead,
  grades: readonly FixedGradeValues[],
): Promise<ClosingCounts> {
  const counts = fixedCounts(grades);
  const [kept] = await tx
    .insert(semesterClosings)
    .values({
      id: head.id,
      periodId: head.periodId,
      closedBy: head.closedBy,
      closedAt: WRITTEN_NOW,
      ...schemeColumns(head.scheme),
      ...counts,
      fileName: head.fileName,
    })
    .returning({ id: semesterClosings.id });
  if (!kept) throw new Error("The closing was not kept.");
  const rows = grades.map((grade) => ({ closingId: kept.id, ...grade }));
  for (let start = 0; start < rows.length; start += GRADES_PER_INSERT) {
    const part = rows.slice(start, start + GRADES_PER_INSERT);
    await tx.insert(fixedCharacterGrades).values(part);
  }
  return counts;
}

/** Keeps the closing of "Tutup semester" with the grade of every row of the list. */
export async function keepClosing(
  tx: Database,
  closing: Closing,
): Promise<ClosingCounts> {
  return keepFixedGrades(tx, closing, closing.rows.map(fixedGradeOf));
}
