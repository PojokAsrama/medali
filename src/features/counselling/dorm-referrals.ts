import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  ne,
  type SQL,
  sql,
} from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import {
  accounts,
  counsellingConsents,
  counsellingSchedules,
  dormRoomPlaces,
  dormRooms,
  mentalHealthMarks,
  students,
  studyPrograms,
} from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { dormInSql, isPlaceRoomOf } from "@/dorms/resident-condition";
import {
  ACTIVE_STATUSES,
  type ScheduleStatus,
} from "@/mental-health/schedule-ids";
import { pageWithin } from "@/ui/list-pages";
import { REFERRALS_PAGE_SIZE } from "./referral-address";
import type { ReferralList, ReferralRow } from "./referral-view";

/**
 * The students whose referrals the account may read, never the
 * account's own student; null for an account without the right.
 */
function referralReachOf(actor: AccountForAccess): SQL | null {
  if (!may(actor.roles, "view_dorm_referrals")) return null;
  const visible = visibleTo(rowLimitForAction(actor, "view_dorm_referrals"));
  if (actor.studentId === null) return visible;
  return and(visible, ne(students.id, actor.studentId)) ?? visible;
}

/**
 * The status of the student row's own active request; a student has one
 * at most. An assignment beside it is not the student's request.
 */
const ACTIVE_SCHEDULE = sql<ScheduleStatus | null>`(
  select ${counsellingSchedules.status} from ${counsellingSchedules}
  where ${counsellingSchedules.studentId} = ${students.id}
    and ${counsellingSchedules.kind} = 'voluntary'
    and ${inArray(counsellingSchedules.status, [...ACTIVE_STATUSES])}
  limit 1
)`;

/** The student row was never asked for consent and has no active request. */
const NOT_FOLLOWED_UP = and(
  sql`not exists (
    select 1 from ${counsellingConsents}
    where ${counsellingConsents.studentId} = ${students.id}
  )`,
  sql`${ACTIVE_SCHEDULE} is null`,
);

interface ReadRow extends Omit<ReferralRow, "dorm" | "room"> {
  dorm: DormId | null;
  floor: number | null;
  roomNumber: string | null;
}

function referralRow(row: ReadRow): ReferralRow {
  const { dorm, floor, roomNumber, ...rest } = row;
  if (dorm === null) {
    throw new Error("A referral of a student outside the dorm was read.");
  }
  const room =
    floor === null || roomNumber === null
      ? null
      : { dorm, floor, number: roomNumber };
  return { ...rest, dorm, room };
}

/** The referrals within reach, of residents of `dorm`. */
function referred(reach: SQL, dorm: SQL): SQL | undefined {
  return and(
    reach,
    eq(mentalHealthMarks.category, "refer"),
    sql`${dorm} is not null`,
  );
}

async function countReferrals(
  db: Database,
  condition: SQL | undefined,
): Promise<number> {
  const [found] = await db
    .select({ matching: count() })
    .from(mentalHealthMarks)
    .innerJoin(students, eq(students.id, mentalHealthMarks.studentId))
    .where(condition);
  return found?.matching ?? 0;
}

/**
 * How many referrals nobody followed up yet; 0, with nothing read, for
 * an account without the right. `today` is today on campus.
 */
export async function countReferralsToFollowUp(
  db: Database,
  actor: AccountForAccess,
  today: string,
): Promise<number> {
  const reach = referralReachOf(actor);
  if (reach === null) return 0;
  const dorm = dormInSql(await readDormDay(db, today));
  return countReferrals(db, and(referred(reach, dorm), NOT_FOLLOWED_UP));
}

/**
 * One page of "Rujukan potensi kesehatan mental dari asrama": each
 * resident who lives in a dorm today and whose current mark is "perlu
 * dirujuk ke konselor", the newest mark first. Each row holds only what
 * the list shows, including the student's consent and active request.
 * Null, with nothing read, for an account without the right to read
 * dorm referrals. `today` is today on campus. `only` narrows it to the
 * referrals not followed up yet, and to fewer rows a page.
 */
export async function readDormReferrals(
  db: Database,
  actor: AccountForAccess,
  page: number,
  today: string,
  only: { notFollowedUp?: boolean; pageSize?: number } = {},
): Promise<ReferralList | null> {
  const reach = referralReachOf(actor);
  if (reach === null) return null;
  const pageSize = only.pageSize ?? REFERRALS_PAGE_SIZE;
  const dorm = dormInSql(await readDormDay(db, today));
  const where = and(
    referred(reach, dorm),
    only.notFollowedUp ? NOT_FOLLOWED_UP : undefined,
  );
  const matching = await countReferrals(db, where);
  const shown = pageWithin(page, matching, pageSize);
  const rows: ReadRow[] = await db
    .select({
      studentId: students.id,
      name: students.name,
      nim: students.nim,
      program: studyPrograms.name,
      dorm,
      floor: dormRooms.floor,
      roomNumber: dormRooms.number,
      observation: mentalHealthMarks.observation,
      markedAt: mentalHealthMarks.changedAt,
      markedBy: accounts.name,
      consent: counsellingConsents.status,
      activeSchedule: ACTIVE_SCHEDULE,
    })
    .from(mentalHealthMarks)
    .innerJoin(students, eq(students.id, mentalHealthMarks.studentId))
    .innerJoin(studyPrograms, eq(studyPrograms.id, students.studyProgramId))
    .innerJoin(accounts, eq(accounts.id, mentalHealthMarks.changedBy))
    .leftJoin(
      counsellingConsents,
      eq(counsellingConsents.studentId, students.id),
    )
    .leftJoin(dormRoomPlaces, eq(dormRoomPlaces.studentId, students.id))
    .leftJoin(
      dormRooms,
      and(eq(dormRooms.id, dormRoomPlaces.roomId), isPlaceRoomOf(dorm)),
    )
    .where(where)
    .orderBy(desc(mentalHealthMarks.changedAt), asc(students.id))
    .limit(pageSize)
    .offset((shown - 1) * pageSize);
  return { rows: rows.map(referralRow), matching, page: shown };
}
