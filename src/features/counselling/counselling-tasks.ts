import {
  and,
  asc,
  count,
  eq,
  inArray,
  lt,
  lte,
  not,
  or,
  type SQL,
} from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { counsellingSchedules, students } from "@/db/schema";
import {
  COUNSELLING_HOURS,
  TO_SCHEDULE_STATUSES,
} from "@/mental-health/schedule-ids";
import {
  CHOSEN_HOLDS_ROLE,
  chosenCounsellor,
  OF_CHOSEN,
} from "./chosen-counsellor";
import {
  type ScheduleTask,
  type ScheduleTasks,
  TASKS_SHOWN,
  type TaskPart,
  UPCOMING_DAYS,
} from "./counselling-tasks-view";
import { countReferralsToFollowUp } from "./dorm-referrals";
import { OF_STUDENT, STATUS_ORDER, visible } from "./schedule-board";
import { hasPassed } from "./schedule-rules";

const { chosenCounsellorId, counsellorId, createdAt, day, hour, id, status } =
  counsellingSchedules;

/** Not for another Konselor: free, or picked for the reader. */
function mayAnswer(actor: AccountForAccess): SQL | undefined {
  return or(eq(chosenCounsellorId, actor.id), not(CHOSEN_HOLDS_ROLE));
}

/** The time of the schedule has begun by `now`, on campus. */
function hasBegun(now: Date): SQL | undefined {
  const today = campusDay(now);
  const begun = COUNSELLING_HOURS.filter((each) => hasPassed(today, each, now));
  return or(lt(day, today), and(eq(day, today), inArray(hour, begun)));
}

/** "Pengajuan perlu dijadwalkan" of the reader. */
function waitsForTime(actor: AccountForAccess): SQL | undefined {
  return and(
    visible(actor),
    inArray(status, [...TO_SCHEDULE_STATUSES]),
    mayAnswer(actor),
  );
}

/** The reader's own sessions that are Dijadwalkan. */
function ownSession(actor: AccountForAccess): SQL | undefined {
  return and(
    visible(actor),
    eq(status, "scheduled"),
    eq(counsellorId, actor.id),
  );
}

/** How many schedules match. */
async function countMatching(
  db: Database,
  condition: SQL | undefined,
): Promise<number> {
  const [counted] = await db
    .select({ matching: count() })
    .from(counsellingSchedules)
    .innerJoin(students, OF_STUDENT)
    .leftJoin(chosenCounsellor, OF_CHOSEN)
    .where(condition);
  return counted?.matching ?? 0;
}

/** The first rows that match, in this order, and how many match in all. */
async function readPart(
  db: Database,
  condition: SQL | undefined,
  order: SQL[],
): Promise<TaskPart<ScheduleTask>> {
  const [rows, matching] = await Promise.all([
    db
      .select({
        id,
        name: students.name,
        nim: students.nim,
        kind: counsellingSchedules.kind,
        status,
        day,
        hour,
      })
      .from(counsellingSchedules)
      .innerJoin(students, OF_STUDENT)
      .leftJoin(chosenCounsellor, OF_CHOSEN)
      .where(condition)
      .orderBy(...order, asc(id))
      .limit(TASKS_SHOWN),
    countMatching(db, condition),
  ]);
  return { rows, matching };
}

/**
 * What waits for the Konselor reading "Tugas Saya": the requests they
 * may give a time, in the order of "Jadwal konseling"; their own
 * sessions whose time has begun and that are still Dijadwalkan, the
 * oldest first; and their own coming sessions, the soonest first.
 * Null, with nothing read, for an account without the right.
 */
export async function readScheduleTasks(
  db: Database,
  actor: AccountForAccess,
  now: Date,
): Promise<ScheduleTasks | null> {
  if (!may(actor.roles, "manage_counselling_schedules")) return null;
  const own = ownSession(actor);
  const begun = hasBegun(now);
  const lastDay = daysAfter(campusDay(now), UPCOMING_DAYS);
  const byTime = [asc(day), asc(hour)];
  const [toSchedule, toClose, upcoming] = await Promise.all([
    readPart(db, waitsForTime(actor), [
      STATUS_ORDER,
      ...byTime,
      asc(createdAt),
    ]),
    readPart(db, and(own, begun), byTime),
    readPart(db, and(own, begun && not(begun), lte(day, lastDay)), byTime),
  ]);
  return { toSchedule, toClose, upcoming };
}

/**
 * The number beside Konseling in the menu: how much waits for the
 * Konselor reading it at `now`, as the parts of "Tugas Saya" count it.
 * The coming sessions are only a reminder, so they do not count. 0, with
 * nothing read, for an account without the rights.
 */
export async function countCounsellingTasks(
  db: Database,
  actor: AccountForAccess,
  now: Date,
): Promise<number> {
  const [schedules, referrals] = await Promise.all([
    may(actor.roles, "manage_counselling_schedules")
      ? countMatching(
          db,
          or(waitsForTime(actor), and(ownSession(actor), hasBegun(now))),
        )
      : 0,
    countReferralsToFollowUp(db, actor, campusDay(now)),
  ]);
  return schedules + referrals;
}
