import { and, eq, inArray, sql } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isDay } from "@/db/is-day";
import {
  dormActivities,
  dormActivityVersions,
  dormDayActivities,
  dormDaySchedules,
} from "@/db/schema";
import type { Parsed } from "@/parsed";
import { shownDay } from "@/ui/day";
import { LOCATION_MAX_LENGTH } from "./activity-limits";
import { ACTIVITIES_NOT_ALLOWED } from "./activity-messages";
import { markChanged } from "./activity-store";
import {
  MESSAGE_DAY_PAST,
  type PlannedActivity,
  planSchedule,
  type SchedulePlan,
} from "./schedule-message-plan";
import { readScheduleMessage } from "./schedule-message-read";
import { readActivitiesFrom } from "./schedule-message-store";

export const MESSAGE_HAS_FAULTS = {
  ok: false,
  error:
    "Ada bagian yang belum bisa dibaca. Betulkan yang merah di bawah kotak, lalu kirim lagi.",
} as const;

export const NO_MESSAGE_ON_DAY = {
  ok: false,
  error: "Tidak ada jarkom pada tanggal ini. Muat ulang halaman.",
} as const;

type Actor = Pick<Account, "id" | "roles">;

/**
 * Lets one message or schedule file in at a time, and holds every
 * activity until the transaction ends.
 */
async function lockSchedule(tx: Database): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('dorm_schedule_upload', 0))`,
  );
  await tx
    .select({ id: dormActivities.id })
    .from(dormActivities)
    .orderBy(dormActivities.id)
    .for("update");
}

async function readAddedIds(tx: Database, day: string): Promise<Set<string>> {
  const added = await tx
    .select({ activityId: dormDayActivities.activityId })
    .from(dormDayActivities)
    .where(
      and(eq(dormDayActivities.day, day), eq(dormDayActivities.isAdded, true)),
    );
  return new Set(added.map((row) => row.activityId));
}

/** What the one-off activity a message adds holds. */
function addedVersion(planned: PlannedActivity) {
  const place = planned.parts[0]?.place ?? "";
  return {
    name: planned.name,
    category: planned.category,
    audience: planned.audience,
    location: place.slice(0, LOCATION_MAX_LENGTH),
    startTime: planned.startTime,
    endTime: planned.endTime,
  };
}

async function addActivity(
  tx: Database,
  actorId: string,
  planned: PlannedActivity,
  day: string,
  today: string,
): Promise<string> {
  const id = crypto.randomUUID();
  await tx
    .insert(dormActivities)
    .values({ id, changedAt: new Date(), changedBy: actorId });
  await tx.insert(dormActivityVersions).values({
    ...addedVersion(planned),
    activityId: id,
    shownFrom: today,
    pattern: "once",
    weekdays: [],
    startsOn: day,
    endsOn: day,
    organiser: "bam",
    organiserName: "",
    isRequired: true,
    rundown: [],
  });
  return id;
}

/** The activity of a planned one, made or brought up to date. */
async function keptActivity(
  tx: Database,
  actorId: string,
  planned: PlannedActivity,
  day: string,
  today: string,
): Promise<string> {
  const { activityId, isAdded } = planned;
  if (activityId === null) {
    return addActivity(tx, actorId, planned, day, today);
  }
  if (isAdded) {
    await tx
      .update(dormActivityVersions)
      .set(addedVersion(planned))
      .where(eq(dormActivityVersions.activityId, activityId));
    await markChanged(tx, activityId, actorId);
  }
  return activityId;
}

/** Marks the added activities of a date as removed from that date. */
async function removeAdded(
  tx: Database,
  actorId: string,
  ids: string[],
  day: string,
): Promise<void> {
  if (ids.length === 0) return;
  await tx
    .update(dormActivities)
    .set({ removedFrom: day, deletedAt: new Date(), deletedBy: actorId })
    .where(inArray(dormActivities.id, ids));
}

interface Sending {
  actorId: string;
  message: string;
  cancelledIds: readonly string[];
  moment: Date;
}

async function keep(
  tx: Database,
  sending: Sending,
  plan: SchedulePlan,
  day: string,
  addedBefore: ReadonlySet<string>,
): Promise<void> {
  const { actorId, message, moment } = sending;
  const today = campusDay(moment);
  const sent = { message, sentBy: actorId, sentAt: moment };
  await tx
    .insert(dormDaySchedules)
    .values({ day, ...sent })
    .onConflictDoUpdate({ target: dormDaySchedules.day, set: sent });
  await tx.delete(dormDayActivities).where(eq(dormDayActivities.day, day));

  const stillAdded = new Set<string>();
  for (const planned of plan.activities) {
    const { startTime, endTime, parts, isAdded } = planned;
    const activityId = await keptActivity(tx, actorId, planned, day, today);
    if (isAdded) stillAdded.add(activityId);
    await tx
      .insert(dormDayActivities)
      .values({ day, activityId, startTime, endTime, parts, isAdded });
  }
  for (const { id } of plan.unmentioned) {
    if (!sending.cancelledIds.includes(id)) continue;
    await tx
      .insert(dormDayActivities)
      .values({ day, activityId: id, isCancelled: true });
  }
  const dropped = [...addedBefore].filter((id) => !stillAdded.has(id));
  await removeAdded(tx, actorId, dropped, day);
}

async function send(tx: Database, sending: Sending): Promise<Parsed<string>> {
  await lockSchedule(tx);
  const today = campusDay(sending.moment);
  const read = readScheduleMessage(sending.message);
  const activities = await readActivitiesFrom(tx, today);
  const addedBefore = read.day
    ? await readAddedIds(tx, read.day)
    : new Set<string>();
  const plan = planSchedule(read, {
    activities,
    addedIds: addedBefore,
    today,
  });
  const { day } = plan;
  if (day !== null && day < today) {
    return { ok: false, error: MESSAGE_DAY_PAST };
  }
  if (day === null || plan.faults.length > 0) return MESSAGE_HAS_FAULTS;
  await keep(tx, sending, plan, day, addedBefore);
  return { ok: true, value: `Jadwal ${shownDay(day)} sudah diubah.` };
}

/**
 * "Kirim" of "Tempel jarkom": changes the schedule of the date the message
 * names, and only of that date, replacing a message sent for it before.
 * `cancelledIds` are the activities chosen as "Ditiadakan" among those the
 * message does not name. The message is read again here. Refused for a
 * role other than Pengelola Asrama, BAM - BPHK and BAM - Kabid Sisfo, for
 * a date gone by, and while a part cannot be read.
 */
export async function sendScheduleMessage(
  db: Database,
  actor: Actor,
  message: string,
  cancelledIds: readonly string[],
  moment: Date = new Date(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_activities")) {
    return ACTIVITIES_NOT_ALLOWED;
  }
  const sending = { actorId: actor.id, message, cancelledIds, moment };
  return db.transaction((tx) => send(tx, sending));
}

/**
 * "Batalkan": brings back the usual schedule of a date, today or later,
 * and takes away the activities its message added.
 */
export async function cancelScheduleMessage(
  db: Database,
  actor: Actor,
  day: string,
  moment: Date = new Date(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_activities")) {
    return ACTIVITIES_NOT_ALLOWED;
  }
  if (!isDay(day)) return NO_MESSAGE_ON_DAY;
  if (day < campusDay(moment)) return { ok: false, error: MESSAGE_DAY_PAST };
  return db.transaction(async (tx) => {
    await lockSchedule(tx);
    const added = await readAddedIds(tx, day);
    const removed = await tx
      .delete(dormDaySchedules)
      .where(eq(dormDaySchedules.day, day))
      .returning({ day: dormDaySchedules.day });
    if (removed.length === 0) return NO_MESSAGE_ON_DAY;
    await removeAdded(tx, actor.id, [...added], day);
    const value = `Jadwal ${shownDay(day)} kembali seperti biasa.`;
    return { ok: true, value } as const;
  });
}
