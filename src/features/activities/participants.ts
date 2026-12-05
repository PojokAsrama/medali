import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { runningPeriodOn } from "@/academic-periods/running-period";
import { levelOf } from "@/academic-periods/stages";
import { studentSemester } from "@/academic-periods/student-semester";

/** How many students of one angkatan count as participants. */
export interface CohortCount {
  cohortYear: number;
  students: number;
}

export type PeriodParts = Pick<AcademicPeriod, "startYear" | "term">;

/**
 * The period that runs today, with how many Aktif students each Tahapan
 * of their own holds today: its PPKS schedules are meant for students by
 * their Tahapan. Those of any other period go by angkatan.
 */
export interface RunningStages extends PeriodParts {
  periodId: string;
  day: string;
  /**
   * How many Aktif students hold each Tahapan, by its number. A plain
   * record, as it goes to the screen parts in the browser.
   */
  stages: Readonly<Record<number, number>>;
}

/** How many Aktif students count as participants, read once for a page. */
export interface ParticipantCounts {
  /** By angkatan, for the schedules of a period that does not run now. */
  cohorts: readonly CohortCount[];
  /** Null while no period runs. */
  running: RunningStages | null;
}

/** Whether two periods are the same one. */
export function isSamePeriod(
  period: PeriodParts,
  other: PeriodParts | null,
): boolean {
  return (
    other !== null &&
    period.startYear === other.startYear &&
    period.term === other.term
  );
}

/** The semesters of a tahap: Penanaman holds semesters 1 and 2. */
export function semestersOfStage(stage: number): number[] {
  return [stage * 2 - 1, stage * 2];
}

/** A student as the rule of who a schedule is meant for reads them. */
export interface Participant {
  cohortYear: number;
  /** Their own Tahapan on the day the rule is read. */
  stage: number;
}

/**
 * Whether a schedule of a PPKS activity of a semester, kept in a period,
 * is meant for a student: in the period that runs, when the semester is
 * in the student's own Tahapan; in any other period, when the student's
 * angkatan was in that semester then.
 */
export function isMeantByPpks(
  student: Participant,
  semester: number,
  period: PeriodParts,
  running: PeriodParts | null,
): boolean {
  if (isSamePeriod(period, running)) return levelOf(semester) === student.stage;
  return isInSemester(student.cohortYear, semester, period);
}

/**
 * Whether the students of an angkatan were students during a period: an
 * angkatan that starts after the first year of the period was not yet.
 */
export function wasStudentIn(
  cohortYear: number,
  period: Pick<PeriodParts, "startYear">,
): boolean {
  return cohortYear <= period.startYear;
}

/**
 * The semester the students of an angkatan are in during a period. An
 * angkatan whose students were not students yet is in none, though the
 * semester rule alone would put them in semester 1.
 */
export function semesterIn(
  cohortYear: number,
  period: PeriodParts,
): number | null {
  if (!wasStudentIn(cohortYear, period)) return null;
  return studentSemester(cohortYear, period);
}

/** Whether the students of an angkatan are in a semester during a period. */
export function isInSemester(
  cohortYear: number,
  semester: number,
  period: PeriodParts,
): boolean {
  return semesterIn(cohortYear, period) === semester;
}

/** A period with the semesters whose PPKS schedules are meant for one student. */
export interface PeriodSemester {
  periodId: string;
  semesters: number[];
}

/**
 * The semesters whose PPKS schedules are meant for a student in each of
 * the periods in which they are a student: in the period that runs on
 * `day`, both semesters of their own Tahapan; in any other, the semester
 * their angkatan was in then. A schedule is meant for them when its
 * period and the semester of its activity are one of these.
 */
export function semestersByPeriod(
  student: Participant,
  periods: readonly (PeriodParts & Pick<AcademicPeriod, "id" | "startsOn">)[],
  day: string,
): PeriodSemester[] {
  const running = runningPeriodOn(periods, day);
  const semesters: PeriodSemester[] = [];
  for (const period of periods) {
    if (period.id === running?.id) {
      semesters.push({
        periodId: period.id,
        semesters: semestersOfStage(student.stage),
      });
      continue;
    }
    const semester = semesterIn(student.cohortYear, period);
    if (semester === null) continue;
    semesters.push({ periodId: period.id, semesters: [semester] });
  }
  return semesters;
}

/**
 * The angkatan, among those that have students, that a schedule of an
 * activity of a semester is meant for: those in that semester during the
 * period the schedule keeps.
 */
export function meantCohortYears(
  counts: readonly CohortCount[],
  semester: number,
  period: PeriodParts,
): number[] {
  return counts
    .map((count) => count.cohortYear)
    .filter((cohortYear) => isInSemester(cohortYear, semester, period));
}

/**
 * How many students take part in a schedule of an activity of a semester:
 * in the period that runs, those whose own Tahapan holds that semester;
 * in any other, those of every angkatan that is in that semester during
 * the period the schedule keeps. None while no period is known.
 */
export function countParticipants(
  counts: ParticipantCounts,
  semester: number,
  period: PeriodParts | null,
): number {
  if (period === null) return 0;
  const { running } = counts;
  if (running !== null && isSamePeriod(period, running)) {
    return running.stages[levelOf(semester)] ?? 0;
  }
  let participants = 0;
  for (const count of counts.cohorts) {
    if (!isInSemester(count.cohortYear, semester, period)) continue;
    participants += count.students;
  }
  return participants;
}
