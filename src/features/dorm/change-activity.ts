import { and, eq, gte } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { momentOf } from "@/db/row-version";
import {
  dormActivityVersions,
  dormAttendanceCounts,
  dormDayActivities,
  dormFloorAttendances,
} from "@/db/schema";
import type { Parsed } from "@/parsed";
import {
  type ActivityInput,
  parseActivity,
  type SentActivity,
} from "./activity-input";
import {
  ACTIVITIES_NOT_ALLOWED,
  ACTIVITY_CHANGED_BY_OTHER,
  ACTIVITY_NOT_FOUND,
  COUNTED_BY_BAM,
  FILLED_BY_COMMANDERS,
  KIND_KEPT,
  ONE_OFF_BEFORE_TODAY,
  ONE_OFF_IS_PAST,
  TYPE_NOT_ON_LIST,
  UNKNOWN_STUDY_PROGRAM,
} from "./activity-messages";
import { isRoutine } from "./activity-row";
import {
  activityTypesOffered,
  lockActivity,
  markChanged,
  putDaysOff,
  readCurrentVersion,
  readDaysOff,
  type StoredVersion,
  studyProgramsExist,
  versionParts,
} from "./activity-store";
import { daysOffToKeep } from "./days-off-kept";

/** Why a checked change may not go in, or null when it may. */
function wrongForNow(
  current: StoredVersion,
  input: ActivityInput,
  today: string,
): Parsed<never> | null {
  if (isRoutine(current) !== isRoutine(input)) return KIND_KEPT;
  if (isRoutine(current)) return null;
  if (current.startsOn < today) return ONE_OFF_IS_PAST;
  if (input.startsOn < today) return ONE_OFF_BEFORE_TODAY;
  return null;
}

/**
 * Keeps the change for today and the days after it. A repeating activity
 * whose version began before today ends that version yesterday and starts
 * a new one today, so the days gone by keep what they showed. A version
 * that began today, and a one-off activity, which lies today or later,
 * are changed as they are.
 */
export async function writeVersion(
  tx: Database,
  current: StoredVersion,
  input: ActivityInput,
  today: string,
): Promise<void> {
  const parts = versionParts(input);
  const isSplit =
    isRoutine(current) &&
    (current.shownFrom === null || current.shownFrom < today);
  if (!isSplit) {
    await tx
      .update(dormActivityVersions)
      .set(parts)
      .where(eq(dormActivityVersions.id, current.id));
    return;
  }
  await tx
    .update(dormActivityVersions)
    .set({ shownUntil: daysAfter(today, -1) })
    .where(eq(dormActivityVersions.id, current.id));
  await tx
    .insert(dormActivityVersions)
    .values({ ...parts, activityId: current.activityId, shownFrom: today });
}

/**
 * The counts of the activity of today and later: those of the days the
 * change is for. The days gone by keep how they were counted.
 */
function countsFrom(activityId: string, today: string) {
  return and(
    eq(dormAttendanceCounts.activityId, activityId),
    gte(dormAttendanceCounts.day, today),
  );
}

/** Whether the activity has a count of today or later, a draft too. */
async function isCounted(
  tx: Database,
  activityId: string,
  today: string,
): Promise<boolean> {
  const [count] = await tx
    .select({ id: dormAttendanceCounts.id })
    .from(dormAttendanceCounts)
    .where(countsFrom(activityId, today))
    .limit(1);
  return count !== undefined;
}

/** Whether a floor of the activity was filled today or later. */
async function isFilledByFloor(
  tx: Database,
  activityId: string,
  today: string,
): Promise<boolean> {
  const [floor] = await tx
    .select({ countId: dormFloorAttendances.countId })
    .from(dormFloorAttendances)
    .innerJoin(
      dormAttendanceCounts,
      eq(dormAttendanceCounts.id, dormFloorAttendances.countId),
    )
    .where(countsFrom(activityId, today))
    .limit(1);
  return floor !== undefined;
}

/**
 * Why "Presensi oleh komandan lantai" may not change, or null when it
 * may: it is not ticked once BAM counted the activity on a day the
 * change is for, so BAM's marks are never announced by a floor, and not
 * unticked once a floor was filled on such a day. The change is for
 * today and later, a one-off activity's own day among them.
 */
async function wrongBoxChange(
  tx: Database,
  current: StoredVersion,
  input: ActivityInput,
  today: string,
): Promise<Parsed<never> | null> {
  if (current.byFloorCommanders === input.byFloorCommanders) return null;
  const id = current.activityId;
  if (input.byFloorCommanders) {
    return (await isCounted(tx, id, today)) ? COUNTED_BY_BAM : null;
  }
  const isFilled = await isFilledByFloor(tx, id, today);
  return isFilled ? FILLED_BY_COMMANDERS : null;
}

interface Change {
  actorId: string;
  id: string;
  /** The moment of the version the form was opened with. */
  openedAt: Date | null;
  sent: SentActivity;
  today: string;
}

async function takeSavedHours(
  tx: Database,
  id: string,
  { startTime, endTime }: ActivityInput,
): Promise<void> {
  await tx
    .update(dormDayActivities)
    .set({ startTime, endTime, parts: [] })
    .where(
      and(
        eq(dormDayActivities.activityId, id),
        eq(dormDayActivities.isCancelled, false),
      ),
    );
}

async function save(
  tx: Database,
  change: Change,
): Promise<Parsed<ActivityInput>> {
  const kept = await lockActivity(tx, change.id);
  if (kept === null) return ACTIVITY_NOT_FOUND;
  const isAsOpened = change.openedAt?.getTime() === kept.changedAt.getTime();
  if (!isAsOpened) return ACTIVITY_CHANGED_BY_OTHER;
  const current = await readCurrentVersion(tx, change.id);
  if (current === null) return ACTIVITY_NOT_FOUND;

  const parsed = parseActivity(change.sent);
  if (!parsed.ok) return parsed;
  const wrong = wrongForNow(current, parsed.value, change.today);
  if (wrong) return wrong;
  const wrongBox = await wrongBoxChange(
    tx,
    current,
    parsed.value,
    change.today,
  );
  if (wrongBox) return wrongBox;
  if (!(await studyProgramsExist(tx, parsed.value.studyProgramIds))) {
    return UNKNOWN_STUDY_PROGRAM;
  }
  if (!(await activityTypesOffered(tx, parsed.value))) return TYPE_NOT_ON_LIST;
  const stored = await readDaysOff(tx, change.id);
  const daysOff = daysOffToKeep(stored, parsed.value.daysOff, change.today);
  if (!daysOff.ok) return daysOff;
  await writeVersion(tx, current, parsed.value, change.today);
  // A one-off takes the hours just saved, not those of an earlier jarkom.
  if (!isRoutine(current)) await takeSavedHours(tx, change.id, parsed.value);
  await putDaysOff(tx, change.id, daysOff.value);
  await markChanged(tx, change.id, change.actorId);
  return { ok: true, value: { ...parsed.value, daysOff: daysOff.value } };
}

/**
 * Changes a dorm activity that is not removed, with who changed it and
 * when, for today and the days after it: the days gone by keep what they
 * showed, their days off among it. `version` is the one the form was opened with: when the
 * activity was changed since, by someone else or by the same form sent
 * before, the change is refused and nothing is overwritten. That is said
 * before any fault in the form itself: the person must first see the
 * newest version. A repeating activity stays repeating, and a one-off
 * activity can be changed only while its day is today or later, and not
 * moved to a day gone by. "Presensi oleh komandan lantai" is not ticked
 * on an activity BAM has a count of today or later, and not unticked
 * once a floor of it was filled today or later. `today` is the day on campus.
 */
export async function changeActivity(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  id: string,
  version: string,
  sent: SentActivity,
  today = campusDay(),
): Promise<Parsed<ActivityInput>> {
  if (!may(actor.roles, "edit_dorm_activities")) {
    return ACTIVITIES_NOT_ALLOWED;
  }
  if (!isUuid(id)) return ACTIVITY_NOT_FOUND;
  const change = {
    actorId: actor.id,
    id,
    openedAt: momentOf(version),
    sent,
    today,
  };
  return db.transaction((tx) => save(tx, change));
}
