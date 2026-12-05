import { count } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import type { CohortCount, ParticipantCounts } from "./participants";

/** How many Aktif students each angkatan has. */
async function readByCohort(db: Database): Promise<CohortCount[]> {
  return db
    .select({ cohortYear: students.cohortYear, students: count() })
    .from(students)
    .where(ACTIVE_MEMBER)
    .groupBy(students.cohortYear);
}

/** How many Aktif students each Tahapan of their own holds. */
async function readByStage(db: Database): Promise<Record<number, number>> {
  const rows = await db
    .select({ stage: students.stage, held: count() })
    .from(students)
    .where(ACTIVE_MEMBER)
    .groupBy(students.stage);
  return Object.fromEntries(rows.map((row) => [row.stage, row.held]));
}

/**
 * How many Aktif students each angkatan has, and each Tahapan of their
 * own, with the period that runs on `day`, today when none is given:
 * read once for a whole page of schedules. Only numbers leave the
 * database, and nobody is named.
 */
export async function readParticipantCounts(
  db: Database,
  day: string = campusDay(),
): Promise<ParticipantCounts> {
  const [cohorts, period, stages] = await Promise.all([
    readByCohort(db),
    readRunningPeriod(db, day),
    readByStage(db),
  ]);
  if (period === null) return { cohorts, running: null };
  const { id, startYear, term } = period;
  return {
    cohorts,
    running: { periodId: id, startYear, term, stages },
  };
}
