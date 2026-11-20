import { and, desc, eq, isNull, lt } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import type { Database } from "@/db/connect";
import { academicPeriods, semesterClosings } from "@/db/schema";

/** A period historical grades may be uploaded for. */
export type UploadablePeriod = Pick<
  AcademicPeriod,
  "id" | "startYear" | "term"
>;

/**
 * Every period whose last day is before `today` and that is not closed,
 * newest first: those whose grades a file may still bring in.
 */
export async function readUploadablePeriods(
  db: Database,
  today: string,
): Promise<UploadablePeriod[]> {
  return db
    .select({
      id: academicPeriods.id,
      startYear: academicPeriods.startYear,
      term: academicPeriods.term,
    })
    .from(academicPeriods)
    .leftJoin(
      semesterClosings,
      eq(semesterClosings.periodId, academicPeriods.id),
    )
    .where(and(lt(academicPeriods.endsOn, today), isNull(semesterClosings.id)))
    .orderBy(desc(academicPeriods.startsOn));
}
