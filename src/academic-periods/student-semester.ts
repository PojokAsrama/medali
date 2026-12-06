import type { AcademicPeriod } from "./academic-period";

const FIRST_SEMESTER = 1;
const LAST_SEMESTER = 8;
const SEMESTERS_A_YEAR = 2;

/**
 * The semester the students of an angkatan were in during a period, from
 * the angkatan year only: two semesters for each year since, then the
 * first or the second one of the year. Never below 1 and never above 8.
 * Only for past periods and sample data: a student's semester now comes
 * from what was entered for them.
 */
export function studentSemester(
  cohortYear: number,
  period: Pick<AcademicPeriod, "startYear" | "term">,
): number {
  const years = period.startYear - cohortYear;
  const inYear = period.term === "odd" ? 1 : 2;
  const semester = years * SEMESTERS_A_YEAR + inYear;
  return Math.min(LAST_SEMESTER, Math.max(FIRST_SEMESTER, semester));
}
