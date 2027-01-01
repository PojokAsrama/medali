import { inArray } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import type { PushMessage } from "@/notifications/push-sender";
import type { Receiver, ScheduledKind } from "@/notifications/send-due";
import { type Resident, takesPart } from "./activity-audience";
import { hoursOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { readDailyActivities } from "./daily-activities";
import { changeOn, partsFor } from "./day-change";
import type { LeaveSpan } from "./leave-cover";
import { readApprovedLeaves, spanOfDay } from "./leave-store";
import { readResidentDorms } from "./violation-residents";

/** Such as Rabu, 14 Okt: after midnight "besok" would be the wrong day. */
const NAMED_DAY = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

/** When an activity starts on a day for a resident of a dorm. */
function startFor(
  activity: ActivityRow,
  resident: Resident,
  day: string,
): string {
  const parts = changeOn(activity.dayChanges, day)?.parts ?? [];
  // A schedule message may give each dorm a time of its own.
  const [first] = partsFor(parts, resident.dorm)
    .map((part) => part.time)
    .sort();
  return first ?? hoursOn(activity, day).startTime;
}

/**
 * What the notification says of the activities of a day that a resident
 * takes part in, or null when there is none.
 */
export function tomorrowWords(
  activities: readonly ActivityRow[],
  resident: Resident,
  day: string,
): string | null {
  const own = activities
    .filter((activity) => takesPart(activity, resident))
    .map((activity) => ({
      name: activity.name,
      start: startFor(activity, resident, day),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const [first] = own;
  if (!first) return null;
  const shown = `${first.name} ${first.start.replace(":", ".")}.`;
  if (own.length === 1) return `1 kegiatan: ${shown}`;
  return `${own.length} kegiatan. Pertama: ${shown}`;
}

/** Whether a leave covers a whole day. */
function covers(leave: LeaveSpan, day: LeaveSpan): boolean {
  return leave.start <= day.start && leave.end >= day.end;
}

async function readAwayAllDay(
  db: Database,
  studentIds: string[],
  day: string,
): Promise<Set<string>> {
  const whole = spanOfDay(day);
  const leaves = await readApprovedLeaves(
    db,
    whole,
    inArray(students.id, studentIds),
  );
  const away = leaves.filter((leave) => covers(leave, whole));
  return new Set(away.map((leave) => leave.studentId));
}

/** The residents among the students, with what decides their activities. */
async function readResidents(
  db: Database,
  studentIds: string[],
  day: string,
): Promise<Map<string, Resident>> {
  const dorms = await readResidentDorms(db, studentIds, day);
  const rows = await db
    .select({
      id: students.id,
      religion: students.religion,
      studyProgramId: students.studyProgramId,
    })
    .from(students)
    .where(inArray(students.id, studentIds));
  const residents = new Map<string, Resident>();
  for (const { id, ...facts } of rows) {
    const dorm = dorms.get(id);
    if (dorm) residents.set(id, { ...facts, dorm });
  }
  return residents;
}

function studentIdsOf(receivers: readonly Receiver[]): string[] {
  return receivers.flatMap(({ studentId }) => studentId ?? []);
}

/**
 * "Kegiatan besok": each evening, the dorm activities a resident takes
 * part in the day after. Someone who lives in no dorm, has no activity or
 * is on approved leave the whole day gets nothing.
 */
export const TOMORROW_NOTICE: ScheduledKind = {
  kind: "tomorrow_activities",
  sendTime: { at: "21:00", lastsHours: 8 },
  async messagesFor(db, receivers, day) {
    const messages = new Map<string, PushMessage>();
    const studentIds = studentIdsOf(receivers);
    if (studentIds.length === 0) return messages;
    const tomorrow = daysAfter(day, 1);
    const activities = await readDailyActivities(db, tomorrow);
    if (activities.length === 0) return messages;
    const residents = await readResidents(db, studentIds, tomorrow);
    const away = await readAwayAllDay(db, studentIds, tomorrow);
    for (const { accountId, studentId } of receivers) {
      if (studentId === null || away.has(studentId)) continue;
      const resident = residents.get(studentId);
      const body = resident && tomorrowWords(activities, resident, tomorrow);
      if (!body) continue;
      messages.set(accountId, {
        title: `Kegiatan ${NAMED_DAY.format(new Date(`${tomorrow}T12:00Z`))}`,
        body,
        path: "/buka/kegiatan",
      });
    }
    return messages;
  },
};
