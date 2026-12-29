import {
  type AttendanceScore,
  attendanceScore,
  type MarkTally,
  meetingScore,
  type ScoredSchedule,
  scorePercent,
  totalScore,
} from "./attendance-score";
import {
  isMeantByPpks,
  type Participant,
  type PeriodParts,
  wasStudentIn,
} from "./participants";
import type { UploadRange } from "./upload-range";

/** A schedule of the running period, with what the score reads of it. */
export interface CountedSchedule extends UploadRange {
  id: string;
  startsOn: string;
  /**
   * The semester of its PPKS activity, which decides whom it is meant
   * for, or null for a special or additional activity, which is meant for
   * those it names.
   */
  semester: number | null;
  isRequired: boolean;
}

/** Where an attendance stands when it changes the score. */
export type KeptStatus = "valid" | "dispensation";

/**
 * Students of one angkatan and one Tahapan of their own who stand the
 * same at every schedule: their
 * valid attendances and dispensations, by the key of the schedule, and
 * who are marked alike at the meetings of the period. They all have the
 * same score, so it is counted once for all of them.
 */
export interface StudentGroup extends Participant {
  kept: Readonly<Record<string, KeptStatus>>;
  /** The keys of the schedules of special or additional activities that name them. */
  chosenIn: readonly string[];
  marks: MarkTally;
  students: number;
}

/**
 * Whether a schedule of the period can be meant for a student: one of a
 * PPKS activity is meant for every student its semester is meant for, in
 * the period that runs by their own Tahapan; one of a special or
 * additional activity only for students in the period, as they see it
 * only then, and only for those it names.
 */
export function isOpenToCohort(
  student: Participant,
  schedule: CountedSchedule,
  period: PeriodParts,
  running: PeriodParts | null,
): boolean {
  if (schedule.semester !== null) {
    return isMeantByPpks(student, schedule.semester, period, running);
  }
  return wasStudentIn(student.cohortYear, period);
}

/** Whether a schedule counts only for the students it names. */
export function isForNamedOnly(schedule: CountedSchedule): boolean {
  return schedule.semester === null;
}

/** Whether a schedule of the period is meant for the students of a group. */
function isMeantFor(
  group: StudentGroup,
  schedule: CountedSchedule,
  period: PeriodParts,
  running: PeriodParts | null,
): boolean {
  if (!isOpenToCohort(group, schedule, period, running)) return false;
  if (!isForNamedOnly(schedule)) return true;
  return group.chosenIn.includes(schedule.id);
}

/** Rerata nilai kehadiran, and how many students it is the mean of. */
export interface MeanScore {
  /** The mean as a percentage with one decimal, or null with nobody. */
  percent: number | null;
  students: number;
}

/** The schedules of the period as the score reads them for one group. */
function scoredFor(
  group: StudentGroup,
  schedules: readonly CountedSchedule[],
  period: PeriodParts,
  running: PeriodParts | null,
): ScoredSchedule[] {
  return schedules
    .filter((schedule) => isMeantFor(group, schedule, period, running))
    .map((schedule) => ({
      ...schedule,
      attendance: group.kept[schedule.id] ?? null,
    }));
}

/**
 * Nilai kehadiran kegiatan of each student of a group, on a day on
 * campus: the schedules of the period meant for them and their marks at
 * the meetings of the period, together. `running` is the period that
 * runs on `today`, or null.
 */
export function groupScore(
  group: StudentGroup,
  schedules: readonly CountedSchedule[],
  period: PeriodParts,
  today: string,
  running: PeriodParts | null,
): AttendanceScore {
  const scored = scoredFor(group, schedules, period, running);
  return totalScore({
    activities: attendanceScore(scored, today),
    meetings: meetingScore(group.marks),
  });
}

/**
 * The mean of Nilai kehadiran kegiatan over the students who have one,
 * on a day on campus. Each student's score is counted by the same rule
 * as on their own page, over the schedules of the period that runs on
 * `today` meant for them and those of special or additional activities they take
 * part in, and over their marks at the meetings of the period. A student
 * with nothing counted yet has no score and is left out of the mean.
 */
export function meanScore(
  groups: readonly StudentGroup[],
  schedules: readonly CountedSchedule[],
  running: PeriodParts,
  today: string,
): MeanScore {
  let total = 0;
  let students = 0;
  for (const group of groups) {
    const percent = scorePercent(
      groupScore(group, schedules, running, today, running),
    );
    if (percent === null) continue;
    total += percent * group.students;
    students += group.students;
  }
  if (students === 0) return { percent: null, students: 0 };
  return { percent: Math.round((total / students) * 10) / 10, students };
}
