/** The semesters a tahap holds when a student moves on one at a time. */
const SEMESTERS_A_STAGE = 2;

/**
 * Whether a semester set for a student counts as their first or their
 * second in the tahap set with it: 1 or 2. Only the semester that ends a
 * tahap in the usual order counts as the second, such as Semester 2 with
 * Penanaman; any other pair counts as the first.
 */
export function semesterInStageOf(semester: number, stage: number): 1 | 2 {
  return semester === stage * SEMESTERS_A_STAGE ? 2 : 1;
}
