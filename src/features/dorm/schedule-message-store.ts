import { and, eq, gt, gte, isNull, or, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  accounts,
  dormActivities,
  dormActivityVersions,
  dormDayActivities,
  dormDaySchedules,
} from "@/db/schema";
import { readVersions } from "./activity-reads";
import type { ActivityRow } from "./activity-row";

/** A message sent for a date, as its bubble shows it. */
export interface SentMessage {
  day: string;
  message: string;
  sentBy: string;
  sentAt: string;
  /** The activities the message added for the date. */
  addedIds: string[];
  /** The activities it took off the date, "Ditiadakan". */
  cancelledIds: string[];
}

/** What "Tempel jarkom" reads a message against. */
export interface ScheduleMessageContext {
  /** Every version that may take place today or later. */
  activities: ActivityRow[];
  /** The messages of today and later, the earliest date first. */
  sent: SentMessage[];
}

function stillFrom(day: string): SQL | undefined {
  return and(
    or(
      isNull(dormActivityVersions.shownUntil),
      gte(dormActivityVersions.shownUntil, day),
    ),
    or(
      isNull(dormActivityVersions.endsOn),
      gte(dormActivityVersions.endsOn, day),
    ),
    or(isNull(dormActivities.removedFrom), gt(dormActivities.removedFrom, day)),
  );
}

export function readActivitiesFrom(
  db: Database,
  day: string,
): Promise<ActivityRow[]> {
  return readVersions(db, stillFrom(day));
}

async function readSent(db: Database, today: string): Promise<SentMessage[]> {
  const [messages, changed] = await Promise.all([
    db
      .select({
        day: dormDaySchedules.day,
        message: dormDaySchedules.message,
        sentBy: accounts.name,
        sentAt: dormDaySchedules.sentAt,
      })
      .from(dormDaySchedules)
      .innerJoin(accounts, eq(accounts.id, dormDaySchedules.sentBy))
      .where(gte(dormDaySchedules.day, today))
      .orderBy(dormDaySchedules.day),
    db
      .select({
        day: dormDayActivities.day,
        activityId: dormDayActivities.activityId,
        isAdded: dormDayActivities.isAdded,
        isCancelled: dormDayActivities.isCancelled,
      })
      .from(dormDayActivities)
      .where(gte(dormDayActivities.day, today)),
  ]);
  return messages.map(({ sentAt, ...message }) => {
    const ofDay = changed.filter((row) => row.day === message.day);
    return {
      ...message,
      sentAt: sentAt.toISOString(),
      addedIds: ofDay.filter((row) => row.isAdded).map((r) => r.activityId),
      cancelledIds: ofDay
        .filter((row) => row.isCancelled)
        .map((r) => r.activityId),
    };
  });
}

export async function readScheduleMessageContext(
  db: Database,
  today: string,
): Promise<ScheduleMessageContext> {
  const [activities, sent] = await Promise.all([
    readActivitiesFrom(db, today),
    readSent(db, today),
  ]);
  // The reading leaves date changes aside, so the browser is not sent them.
  return {
    activities: activities.map((row) => ({ ...row, dayChanges: [] })),
    sent,
  };
}
