import { and, asc, between, inArray, isNotNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import {
  firstDayOf,
  isMonth,
  lastDayOf,
  monthOfDay,
} from "@/academic-periods/month-grid";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { counsellingSchedules, students } from "@/db/schema";
import {
  CALENDAR_STATUSES,
  type CalendarMark,
  type CalendarMonth,
  isCalendarStatus,
} from "./month-calendar-view";
import { OF_STUDENT, readScheduleCard, visible } from "./schedule-board";
import type { CounsellorScheduleCard } from "./schedule-view";

/**
 * "Kalender konseling" of Konselor: the requests of the month asked for
 * when it is one, or else of the running month, that wait for a time or
 * have one agreed, each with its day, hour, student and status, by day
 * and hour. Every Jenis, of every student who is not removed. Null for
 * an account without the right.
 */
export async function readMonthCalendar(
  db: Database,
  actor: AccountForAccess,
  asked: string | null,
  today: string = campusDay(),
): Promise<CalendarMonth | null> {
  if (!may(actor.roles, "view_counselling_calendar")) return null;
  const month = asked !== null && isMonth(asked) ? asked : monthOfDay(today);
  const rows = await db
    .select({
      id: counsellingSchedules.id,
      day: counsellingSchedules.day,
      hour: counsellingSchedules.hour,
      status: counsellingSchedules.status,
      name: students.name,
    })
    .from(counsellingSchedules)
    .innerJoin(students, OF_STUDENT)
    .where(
      and(
        visible(actor),
        inArray(counsellingSchedules.status, [...CALENDAR_STATUSES]),
        isNotNull(counsellingSchedules.hour),
        between(counsellingSchedules.day, firstDayOf(month), lastDayOf(month)),
      ),
    )
    .orderBy(
      asc(counsellingSchedules.day),
      asc(counsellingSchedules.hour),
      asc(students.name),
      asc(counsellingSchedules.id),
    );
  const marks: CalendarMark[] = [];
  for (const { day, hour, status, ...row } of rows) {
    if (day === null || hour === null || !isCalendarStatus(status)) continue;
    marks.push({ ...row, day, hour, status });
  }
  return { month, today, marks };
}

/**
 * The one request a mark of the calendar asks "Jadwal konseling" to show
 * alone: its card when the reader is Konselor and may see it, and null
 * for any other reader, an id that is none, or one not found.
 */
export async function readCalendarCard(
  db: Database,
  actor: AccountForAccess,
  asked: string | null,
): Promise<CounsellorScheduleCard | null> {
  if (asked === null || !isUuid(asked)) return null;
  if (!may(actor.roles, "view_counselling_calendar")) return null;
  if (!may(actor.roles, "manage_counselling_schedules")) return null;
  return readScheduleCard(db, actor, asked);
}
