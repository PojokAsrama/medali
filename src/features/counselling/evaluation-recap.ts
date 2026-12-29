import { and, asc, eq, gte, lt } from "drizzle-orm";
import type { AcademicPeriod } from "@/academic-periods/academic-period";
import { campusDay } from "@/academic-periods/campus-day";
import { periodTitle } from "@/academic-periods/period-labels";
import { runningPeriodOn } from "@/academic-periods/running-period";
import { readAcademicPeriods } from "@/academic-periods/stored-periods";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import {
  accounts,
  counsellingEvaluations,
  counsellingSessions,
} from "@/db/schema";
import { withTitle } from "./duty-list";
import {
  type Recap,
  type RecapRow,
  recapOf,
  recapOfPart,
} from "./evaluation-recap-rules";

/** A semester the recap can show, as the choice names it. */
export interface SemesterChoice {
  id: string;
  title: string;
}

/** A Konselor the recap can show, as the choice names them. */
export interface CounsellorChoice {
  id: string;
  /** The name with the title, or "Saya sendiri" for the reader. */
  name: string;
}

/**
 * "Rekap Evaluasi Konseling" of one semester, of all Konselor or of one,
 * with the semesters and the Konselor to pick.
 */
export interface EvaluationRecap extends Recap {
  /** Every stored semester, the newest first. */
  semesters: SemesterChoice[];
  /** The semester shown, or null while no period is stored. */
  semester: SemesterChoice | null;
  /** The Konselor the reader may pick besides "Semua konselor". */
  counsellors: CounsellorChoice[];
  /** The Konselor shown, or null for "Semua konselor". */
  counsellor: CounsellorChoice | null;
}

/** What the address asks the recap for; null for the running semester or all Konselor. */
export interface RecapAsked {
  periodId: string | null;
  counsellorId: string | null;
}

export const OWN_RECAP = "Saya sendiri";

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

/** The sessions held in a semester: from its start to the next start. */
function inSemester(period: AcademicPeriod, until: string | null) {
  return and(
    gte(counsellingSessions.day, period.startsOn),
    until === null ? undefined : lt(counsellingSessions.day, until),
  );
}

/**
 * The scores and Saran/Masukan of the sessions held in a semester, of
 * every Konselor or of the one who recorded them. Only these are read:
 * never who sent them, of which session, or when.
 */
function readRows(
  db: Database,
  period: AcademicPeriod,
  until: string | null,
  writerId: string | null,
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
        inSemester(period, until),
        writerId === null
          ? undefined
          : eq(counsellingSessions.writtenBy, writerId),
      ),
    );
}

/** The recap of one Konselor, held back while the others have 1 or 2. */
async function recapOfCounsellor(
  db: Database,
  period: AcademicPeriod,
  until: string | null,
  writerId: string,
  total: number,
): Promise<Recap> {
  const rows = await readRows(db, period, until, writerId);
  return recapOfPart(rows, total - rows.length);
}

/**
 * Every account that recorded a session evaluated in the semester, by
 * name, also one that no longer holds the role Konselor.
 */
async function readWriters(
  db: Database,
  period: AcademicPeriod,
  until: string | null,
): Promise<CounsellorChoice[]> {
  const found = await db
    .selectDistinct({
      id: accounts.id,
      name: accounts.name,
      title: accounts.title,
    })
    .from(counsellingEvaluations)
    .innerJoin(
      counsellingSessions,
      eq(counsellingSessions.id, counsellingEvaluations.sessionId),
    )
    .innerJoin(accounts, eq(accounts.id, counsellingSessions.writtenBy))
    .where(inSemester(period, until))
    .orderBy(asc(accounts.name), asc(accounts.id));
  return found.map((row) => ({
    id: row.id,
    name: withTitle(row.name, row.title),
  }));
}

/**
 * The Konselor the reader may pick among those who recorded a session
 * evaluated in the semester: any of them for one who may read each, only
 * themselves as "Saya sendiri" for one who keeps sessions, and none for
 * any other.
 */
async function choicesFor(
  db: Database,
  account: AccountForAccess,
  period: AcademicPeriod,
  until: string | null,
): Promise<CounsellorChoice[]> {
  const writers = await readWriters(db, period, until);
  if (may(account.roles, "view_evaluations_of_each_counsellor")) {
    return writers;
  }
  if (!may(account.roles, "keep_counselling_sessions")) return [];
  const own = writers.some((each) => each.id === account.id);
  return own ? [{ id: account.id, name: OWN_RECAP }] : [];
}

/**
 * "Rekap Evaluasi Konseling" of the semester asked for when it is stored,
 * or else of the running one, and of the Konselor asked for when the
 * reader may pick them in that semester, or else of all Konselor. Null
 * for an account without the right. A session belongs to the semester
 * running on its day, and to the Konselor who recorded it.
 */
export async function readEvaluationRecap(
  db: Database,
  account: AccountForAccess,
  asked: RecapAsked,
  today: string = campusDay(),
): Promise<EvaluationRecap | null> {
  if (!may(account.roles, "view_counselling_evaluations")) return null;
  const periods = await readAcademicPeriods(db);
  const askedPeriod = periods.find((period) => period.id === asked.periodId);
  const period = askedPeriod ?? runningPeriodOn(periods, today);
  const semesters = periods.map(choiceOf);
  if (period === null) {
    const none = { counsellors: [], counsellor: null };
    return { semesters, semester: null, ...none, ...recapOf([]) };
  }
  const until = nextStart(periods, period);
  const counsellors = await choicesFor(db, account, period, until);
  const counsellor =
    counsellors.find((each) => each.id === asked.counsellorId) ?? null;
  const all = await readRows(db, period, until, null);
  const recap =
    counsellor === null
      ? recapOf(all)
      : await recapOfCounsellor(db, period, until, counsellor.id, all.length);
  return {
    semesters,
    semester: choiceOf(period),
    counsellors,
    counsellor,
    ...recap,
  };
}
