import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { levelOf } from "@/academic-periods/stages";

/*
 * How many active students each tahap holds. Read by the screen parts in
 * the browser, so nothing here may take from the database code.
 */

const TAHAP_COUNT = 4;

/** The active students in one Tahapan of their own. */
export interface StageCount {
  stage: number;
  students: number;
}

/** The period the students are counted in, or null while none runs. */
export type CountedPeriod = Pick<AcademicPeriod, "startYear" | "term"> | null;

/** How many active students are in each Tahapan, from Penanaman to Pematangan. */
export interface StageCounts {
  stages: readonly number[];
}

/**
 * Counts the students by their own Tahapan. While no period runs, every
 * tahap holds none.
 */
export function stageCounts(
  counted: readonly StageCount[],
  period: CountedPeriod,
): StageCounts {
  const stages: number[] = new Array(TAHAP_COUNT).fill(0);
  if (period === null) return { stages };
  for (const { stage, students } of counted) {
    stages[stage - 1] = (stages[stage - 1] ?? 0) + students;
  }
  return { stages };
}

/**
 * The Target peserta of a PPKS activity that has none typed: the active
 * students whose own Tahapan is the tahap of its semester, as those are
 * the students it is meant for.
 */
export function autoTarget(counts: StageCounts, semester: number): number {
  return tahapCount(counts, levelOf(semester));
}

/** The active students whose own Tahapan is a tahap. */
export function tahapCount(counts: StageCounts, tahapNo: number): number {
  return counts.stages[tahapNo - 1] ?? 0;
}
