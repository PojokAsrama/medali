import { STAGES } from "./stages";

/** The semesters a student may be in, Semester 1 to Semester 8. */
export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** The semesters a tahap holds when a student moves on one at a time. */
const SEMESTERS_A_STAGE = 2;

const LAST_SEMESTER = SEMESTERS.length;

/** Pematangan, the last tahap, which a student does not move on from. */
const LAST_STAGE = STAGES.length;

/**
 * Whether a semester set for a student counts as their first or their
 * second in the tahap set with it: 1 or 2. Only the semester that ends a
 * tahap in the usual order counts as the second, such as Semester 2 with
 * Penanaman; any other pair counts as the first.
 */
export function semesterInStageOf(semester: number, stage: number): 1 | 2 {
  return semester === stage * SEMESTERS_A_STAGE ? 2 : 1;
}

export interface SemesterAndStage {
  /** Semester 1 to Semester 8. */
  semester: number;
  /** The tahap: 1 for Penanaman to 4 for Pematangan. */
  stage: number;
}

/** A Semester and Tahapan with whether it is the first or second in it. */
export interface PlaceInStage extends SemesterAndStage {
  semesterInStage: number;
}

/** What is kept of a student's Semester and Tahapan. */
export interface EnteredSemester extends PlaceInStage {
  /** The campus day they were set, year-month-day. */
  semesterSetOn: string;
}

/**
 * What is kept when a Semester and Tahapan are set for a student on a
 * day. `now` is where the student is that day, null for a new student:
 * when the pair chosen is the same, the student keeps their place in the
 * tahap, so saving them again does not hold them back a semester.
 */
export function enteredOn(
  chosen: SemesterAndStage,
  now: PlaceInStage | null,
  day: string,
): EnteredSemester {
  const isSame =
    now !== null &&
    now.semester === chosen.semester &&
    now.stage === chosen.stage;
  const semesterInStage = isSame
    ? now.semesterInStage
    : semesterInStageOf(chosen.semester, chosen.stage);
  const { semester, stage } = chosen;
  return { semester, stage, semesterInStage, semesterSetOn: day };
}

/**
 * How many of the periods that begin on these days began after `setOn`,
 * up to and on `day`.
 */
function periodsBegun(
  periodStarts: readonly string[],
  setOn: string,
  day: string,
): number {
  return periodStarts.filter((start) => start > setOn && start <= day).length;
}

/**
 * Where a student moves on to when `steps` academic periods began: one
 * semester for each. Two semesters in a tahap move them to the next one;
 * Semester 8 and Pematangan are the last.
 */
export function movedOn(place: PlaceInStage, steps: number): PlaceInStage {
  const { semester, stage, semesterInStage } = place;
  const inStage = semesterInStage - 1 + steps;
  const stageNow = stage + Math.floor(inStage / SEMESTERS_A_STAGE);
  return {
    semester: Math.min(LAST_SEMESTER, semester + steps),
    stage: Math.min(LAST_STAGE, stageNow),
    semesterInStage: stageNow > LAST_STAGE ? 2 : (inStage % 2) + 1,
  };
}

/**
 * Where a student is on a day: what was entered, moved on by one semester
 * for each academic period that began since, if they are Aktif. A student
 * who is not Aktif does not move.
 * `periodStarts` are the first days of the academic periods.
 */
export function placeOn(
  entered: EnteredSemester,
  isActive: boolean,
  periodStarts: readonly string[],
  day: string,
): PlaceInStage {
  const { semester, stage, semesterInStage } = entered;
  if (!isActive) return { semester, stage, semesterInStage };
  const steps = periodsBegun(periodStarts, entered.semesterSetOn, day);
  return movedOn(entered, steps);
}
