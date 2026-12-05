import type { AcademicPeriod } from "@/academic-periods/academic-period";

/*
 * How many active students each semester and tahap holds. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

const SEMESTERS = 8;
const TAHAP_COUNT = 4;

/** The active students in one Semester and Tahapan of their own. */
export interface PlaceCount {
  semester: number;
  stage: number;
  students: number;
}

/** The period the semesters are counted in, or null while none runs. */
export type CountedPeriod = Pick<AcademicPeriod, "startYear" | "term"> | null;

/**
 * How many active students are in each semester, from semester 1 to 8,
 * and in each Tahapan, from Penanaman to Pematangan.
 */
export interface SemesterCounts {
  semesters: readonly number[];
  stages: readonly number[];
}

/** The active students in one semester. */
export function studentsIn(counts: SemesterCounts, semester: number): number {
  return counts.semesters[semester - 1] ?? 0;
}

/**
 * Counts the students by their own Semester and by their own Tahapan.
 * While no period runs, every semester and tahap holds none.
 */
export function semesterCounts(
  places: readonly PlaceCount[],
  period: CountedPeriod,
): SemesterCounts {
  const semesters: number[] = new Array(SEMESTERS).fill(0);
  const stages: number[] = new Array(TAHAP_COUNT).fill(0);
  if (period === null) return { semesters, stages };
  for (const place of places) {
    semesters[place.semester - 1] =
      (semesters[place.semester - 1] ?? 0) + place.students;
    stages[place.stage - 1] = (stages[place.stage - 1] ?? 0) + place.students;
  }
  return { semesters, stages };
}

/**
 * The Target peserta of a PPKS activity that has none typed: the active
 * students of its semester. A semester without any, such as one whose
 * new angkatan is not put in yet, takes the semester before it.
 */
export function autoTarget(counts: SemesterCounts, semester: number): number {
  const inSemester = studentsIn(counts, semester);
  if (inSemester > 0) return inSemester;
  return studentsIn(counts, semester - 1);
}

/** The active students whose own Tahapan is a tahap. */
export function tahapCount(counts: SemesterCounts, tahapNo: number): number {
  return counts.stages[tahapNo - 1] ?? 0;
}
