import type { CampusMoment } from "@/academic-periods/campus-clock";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { runningPeriodOn } from "@/academic-periods/running-period";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import type { AccountForAccess } from "@/auth/access";
import { readClosedSemesters } from "@/character-grades/closed-semesters";
import type { Database } from "@/db/connect";
import {
  attendanceScore,
  type MarkTally,
  meetingDispensations,
  meetingScore,
  NO_MARKS,
  type ScoreParts,
} from "./attendance-score";
import type { AttendanceStatus } from "./attendance-status";
import { clarificationSemesters } from "./clarification-semesters";
import type {
  ClarificationSemester,
  ShownClarification,
} from "./clarification-time";
import { readOwnMarks } from "./meeting-marks";
import { readOwnClarifications } from "./own-clarifications";
import { type OwnStudent, readOwnStudent } from "./own-student";
import { semestersByPeriod } from "./participants";
import { hasStarted } from "./schedule-attendance";
import { scheduleStatus } from "./schedule-status";
import type { StudentSchedule } from "./student-schedule";
import {
  meantFor,
  readAllSchedules,
  readBegunSchedules,
  readComingSchedules,
  readOwnAttendances,
  readPastSchedules,
  type ScheduleHistory,
} from "./student-schedules";

/** What Kegiatan karakter shows a student of their own activities. */
export interface StudentActivities {
  /** The moment on campus every status here is told at. */
  now: CampusMoment;
  /** The tahap they are in now, or null while none is known. */
  stage: number | null;
  /** Nilai kehadiran kegiatan, over the running period. */
  score: ScoreParts;
  /** The photos of the running period that wait to be checked. */
  waiting: number;
  /** The dispensations of the running period. */
  dispensations: number;
  /** The schedules that run today or still take photos. */
  current: StudentSchedule[];
  /** The next few schedules. */
  coming: StudentSchedule[];
  history: ScheduleHistory;
  /**
   * Their newest clarification for each schedule of the history shown, by
   * the key of the schedule. A schedule they never asked about has none.
   */
  clarifications: Record<string, ShownClarification>;
  /** Every stored semester, which tells until when a clarification may be sent. */
  semesters: ClarificationSemester[];
}

export type StudentActivitiesAnswer =
  | { kind: "refused" }
  | { kind: "found"; activities: StudentActivities };

/** Whether a schedule runs or takes photos at a moment. */
export function isCurrent(
  schedule: StudentSchedule,
  now: CampusMoment,
): boolean {
  const status = scheduleStatus(schedule, now);
  return status === "open" || status === "not_open_yet";
}

function countWith(
  schedules: readonly StudentSchedule[],
  status: AttendanceStatus,
): number {
  return schedules.filter((each) => each.attendance?.status === status).length;
}

function scored(schedule: StudentSchedule) {
  return { ...schedule, attendance: schedule.attendance?.status ?? null };
}

/**
 * The student's own marks at the meetings of the running period. A
 * student who is not Aktif counts none, as they take part in no activity.
 */
function readCountedMarks(
  db: Database,
  student: OwnStudent,
  runningId: string | undefined,
): Promise<MarkTally> {
  if (!student.isActive || runningId === undefined) {
    return Promise.resolve(NO_MARKS);
  }
  return readOwnMarks(db, student.id, runningId);
}

/**
 * The activities of the student of an account, at a moment: the running
 * and the coming ones, one page of the history, and the numbers of the
 * running period. Only schedules meant for them are read, and only their
 * own attendance. A student who is not Aktif takes part in none. An
 * account without the right, or with no student record of its own, is
 * refused. `keepsFiles` is whether this place has a file storage.
 */
export async function readStudentActivities(
  db: Database,
  account: AccountForAccess,
  at: Date,
  historyPage: number,
  keepsFiles: boolean,
): Promise<StudentActivitiesAnswer> {
  const now = { day: campusDay(at), time: campusTime(at) };
  const student = await readOwnStudent(db, account);
  if (student === null) return { kind: "refused" };
  const periods = await readAcademicPeriods(db);
  const semesters = student.isActive
    ? semestersByPeriod(student, periods, now.day)
    : [];
  const running = runningPeriodOn(periods, now.day);
  const ofRunning = semesters.filter(
    ({ periodId }) => periodId === running?.id,
  );
  const meant = meantFor(semesters, student);

  const [begun, coming, history, counted, marks, closed] = await Promise.all([
    readBegunSchedules(db, meant, now.day),
    readComingSchedules(db, meant, now.day),
    readPastSchedules(db, meant, now.day, historyPage),
    readAllSchedules(db, meantFor(ofRunning, student)),
    readCountedMarks(db, student, running?.id),
    readClosedSemesters(db),
  ]);
  const current = begun.filter((schedule) => isCurrent(schedule, now));
  const attended = [...current, ...history.schedules, ...counted];
  const [attendances, clarifications] = await Promise.all([
    readOwnAttendances(
      db,
      student.id,
      attended.map((schedule) => schedule.id),
    ),
    readOwnClarifications(
      db,
      student.id,
      history.schedules.map((schedule) => schedule.id),
      keepsFiles,
    ),
  ]);
  function withOwn(schedule: StudentSchedule): StudentSchedule {
    return { ...schedule, attendance: attendances.get(schedule.id) ?? null };
  }
  // A schedule moved to dates that have not started counts in no number
  // until its first day, though a photo of it came in before.
  const countedOwn = counted
    .filter((schedule) => hasStarted(schedule, now.day))
    .map(withOwn);

  return {
    kind: "found",
    activities: {
      now,
      stage: ofRunning.length > 0 ? student.stage : null,
      score: {
        activities: attendanceScore(countedOwn.map(scored), now.day),
        meetings: meetingScore(marks),
      },
      waiting: countWith(countedOwn, "waiting"),
      dispensations:
        countWith(countedOwn, "dispensation") + meetingDispensations(marks),
      current: current.map(withOwn),
      coming,
      history: { ...history, schedules: history.schedules.map(withOwn) },
      clarifications: Object.fromEntries(clarifications),
      semesters: clarificationSemesters(periods, closed),
    },
  };
}
