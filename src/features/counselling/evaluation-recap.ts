import { and, eq, gte, lt } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { campusDay } from "@/academic-periods/campus-day";
import { periodTitle } from "@/academic-periods/period-labels";
import { runningPeriodOn } from "@/academic-periods/running-period";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { counsellingEvaluations, counsellingSessions } from "@/db/schema";
import { type Recap, type RecapRow, recapOf } from "./evaluation-recap-rules";

/** A semester the recap can show, as the choice names it. */
export interface SemesterChoice {
  id: string;
  title: string;
}

/** "Rekap Evaluasi Konseling" of one semester, with the semesters to pick. */
export interface EvaluationRecap extends Recap {
  /** Every stored semester, the newest first. */
  semesters: SemesterChoice[];
  /** The semester shown, or null while no period is stored. */
  semester: SemesterChoice | null;
}

function choiceOf(period: AcademicPeriod): SemesterChoice {
  return { id: period.id, title: periodTitle(period) };
}

/**
 * The day the next semester starts, or null for the newest. A day between
 * two semesters belongs to the one that ended last, as on the rest of the
 * app, so a semester runs until the next one starts.
 */
function nextStart(
  periods: readonly AcademicPeriod[],
  period: AcademicPeriod,
): string | null {
  let next: string | null = null;
  for (const other of periods) {
    if (other.startsOn <= period.startsOn) continue;
    if (next === null || other.startsOn < next) next = other.startsOn;
  }
  return next;
}

/**
 * The scores and Saran/Masukan of the sessions held in a semester. Only
 * these are read: never who sent them, of which session, or when.
 */
function readRows(
  db: Database,
  period: AcademicPeriod,
  until: string | null,
): Promise<RecapRow[]> {
  return db
    .select({
      scores: counsellingEvaluations.scores,
      suggestion: counsellingEvaluations.suggestion,
    })
    .from(counsellingEvaluations)
    .innerJoin(
      counsellingSessions,
      eq(counsellingSessions.id, counsellingEvaluations.sessionId),
    )
    .where(
      and(
        gte(counsellingSessions.day, period.startsOn),
        until === null ? undefined : lt(counsellingSessions.day, until),
      ),
    );
}

/**
 * "Rekap Evaluasi Konseling" of the semester asked for when it is stored,
 * or else of the running one, or null for an account without the right.
 * A session belongs to the semester running on its day.
 */
export async function readEvaluationRecap(
  db: Database,
  account: AccountForAccess,
  askedPeriodId: string | null,
  today: string = campusDay(),
): Promise<EvaluationRecap | null> {
  if (!may(account.roles, "view_counselling_evaluations")) return null;
  const periods = await readAcademicPeriods(db);
  const asked = periods.find((period) => period.id === askedPeriodId);
  const period = asked ?? runningPeriodOn(periods, today);
  const semesters = periods.map(choiceOf);
  if (period === null) {
    return { semesters, semester: null, ...recapOf([]) };
  }
  const rows = await readRows(db, period, nextStart(periods, period));
  return { semesters, semester: choiceOf(period), ...recapOf(rows) };
}
