import { and, type SQL } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { campusDay } from "@/academic-periods/campus-day";
import { periodTitle } from "@/academic-periods/period-labels";
import { runningPeriodOn } from "@/academic-periods/running-period";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import { readClearedAfter } from "./cleared-in-letters";
import { type ClearingList, readClearingList } from "./clearing-list";
import { type ReductionList, readReductionList } from "./reduction-list";
import type { SemesterChoice } from "./rekap-filters";
import { type RemovalList, readRemovalList } from "./removal-list";
import { readStudentLetters, type ShownLetter } from "./student-letters";
import type { StaffViolationParams } from "./violation-address";
import {
  readStaffAnnouncement,
  type StaffAnnouncement,
} from "./violation-announcement";
import {
  type Rekap,
  readStudentViolations,
  readViolationNumbers,
  readViolationRekap,
  type StudentViolations,
  type ViolationNumbers,
} from "./violation-board";
import { NOT_REDUCED } from "./violation-conditions";
import { type PeriodDays, periodDays } from "./violation-periods";
import { readLetterMarks } from "./warning-calls";
import type { WarningLevel } from "./warning-ids";

/** What the staff screen of Pelanggaran shows, but Jadwal publikasi. */
/** An SP in the box of a student. */
export interface BoxLetter extends ShownLetter {
  /** How many violations it counted were cleared after it was issued. */
  clearedAfter: number;
}

export interface StaffViolations {
  numbers: ViolationNumbers;
  announcement: StaffAnnouncement;
  rekap: Rekap;
  semesters: SemesterChoice[];
  /** The semester shown, or null while no period is stored. */
  semester: SemesterChoice | null;
  /** The student whose box is open, or null for none. */
  student: StudentViolations | null;
  /** The highest SP of the semester of each student of the rekap page who has one. */
  marks: Record<string, WarningLevel>;
  /** The SPs of the semester of the student whose box is open. */
  letters: BoxLetter[];
  /**
   * "Riwayat pengurangan pelanggaran" of the semester, or null for an
   * account that does not read reductions, or while no period is stored.
   */
  reductions: ReductionList | null;
  /**
   * "Riwayat penghapusan" of the semester, or null for an account that
   * does not read removals, or while no period is stored.
   */
  removals: RemovalList | null;
  /**
   * "Riwayat pemutihan" of the semester, or null for an account that does
   * not read clearings, or while no period is stored.
   */
  clearings: ClearingList | null;
}

const NO_REKAP: Rekap = { rows: [], matching: 0, page: 1 };

/** The semester asked for when it is stored, or else the running one. */
function semesterOf(
  periods: AcademicPeriod[],
  asked: string | null,
  today: string,
): AcademicPeriod | null {
  const chosen = periods.find((period) => period.id === asked);
  return chosen ?? runningPeriodOn(periods, today);
}

/**
 * Everything the staff screen reads, of the students `visible` holds, at
 * `now` by the server's clock: the numbers, one day of the announcement,
 * the rekap of the semester with the SP of each student, and the box of
 * one student with their SPs: with Hasil klarifikasi and the proposal
 * note only `withResults`. A reduced violation shows, as Dikurangi with
 * its reason, and "Riwayat pengurangan pelanggaran" is read, only
 * `withReductions`; to anyone else a reduced violation is gone, as it is
 * from the announcement. "Riwayat penghapusan" is read only
 * `withRemovals`; a removed violation is gone everywhere else. A cleared
 * violation shows as Diputihkan in the box of the student, and "Riwayat
 * pemutihan" is read only `withClearings`.
 */
export async function readStaffViolations(
  db: Database,
  visibleStudents: SQL,
  params: StaffViolationParams,
  now: Date,
  withResults: boolean,
  withReductions: boolean,
  withRemovals = false,
  withClearings = false,
): Promise<StaffViolations> {
  const visible = withReductions
    ? visibleStudents
    : (and(visibleStudents, NOT_REDUCED) ?? visibleStudents);
  const periods = await readAcademicPeriods(db);
  const period = semesterOf(periods, params.periodId, campusDay(now));
  const days = period === null ? null : periodDays(periods, period.id);
  const { studentId } = params;
  // Read side by side: none of them waits for another.
  const [
    announcement,
    numbers,
    rekap,
    student,
    reductions,
    removals,
    clearings,
  ] = await Promise.all([
    readStaffAnnouncement(
      db,
      visible,
      now,
      params.day,
      params.announcementPage,
    ),
    readViolationNumbers(db, visible, now, days),
    days === null
      ? NO_REKAP
      : readViolationRekap(db, visible, now, days, params.query, params.page),
    days === null || studentId === null
      ? null
      : readStudentViolations(
          db,
          visible,
          studentId,
          now,
          days,
          params.studentPage,
        ),
    days === null || !withReductions
      ? null
      : readReductionList(db, visible, days, params.reductionPage),
    days === null || !withRemovals
      ? null
      : readRemovalList(db, visibleStudents, days, params.removalPage),
    days === null || !withClearings
      ? null
      : readClearingList(db, visibleStudents, days, params.clearingPage),
  ]);
  const semesters = periods.map((each) => ({
    id: each.id,
    title: periodTitle(each),
  }));
  const semester =
    period === null ? null : { id: period.id, title: periodTitle(period) };
  const { marks, letters } =
    period === null || days === null
      ? NO_WARNINGS
      : await readWarningsOf(
          db,
          { id: period.id, days },
          rekap,
          student,
          withResults,
        );
  return {
    numbers,
    announcement,
    rekap,
    semesters,
    semester,
    student,
    marks,
    letters,
    reductions,
    removals,
    clearings,
  };
}

const NO_WARNINGS = { marks: {}, letters: [] };

/** The SPs of a student, each with how many violations it counted were cleared since. */
async function readBoxLetters(
  db: Database,
  semester: { id: string; days: PeriodDays },
  studentId: string,
  withResults: boolean,
): Promise<BoxLetter[]> {
  const letters = await readStudentLetters(
    db,
    semester.id,
    studentId,
    withResults,
  );
  return Promise.all(
    letters.map(async (letter) => ({
      ...letter,
      clearedAfter: await readClearedAfter(
        db,
        semester.days,
        studentId,
        letter.issuedAt,
      ),
    })),
  );
}

/** The SP marks of the rekap page, and the SPs of the student whose box is open. */
async function readWarningsOf(
  db: Database,
  semester: { id: string; days: PeriodDays },
  rekap: Rekap,
  student: StudentViolations | null,
  withResults: boolean,
) {
  const ids = rekap.rows.map((row) => row.studentId);
  const [marks, letters] = await Promise.all([
    readLetterMarks(db, semester.id, ids),
    student === null
      ? []
      : readBoxLetters(db, semester, student.studentId, withResults),
  ]);
  return { marks, letters };
}
