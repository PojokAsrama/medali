import { type AnyColumn, asc, eq, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import {
  dormActivities,
  dormActivityDaysOff,
  dormActivityVersions,
  dormDayActivities,
  studyPrograms,
} from "@/db/schema";
import { hourAndMinute } from "@/db/stored-time";
import { type Hours, hoursOn } from "./activity-days";
import type { OtherHours } from "./activity-ids";
import type { ActivityRow } from "./activity-row";
import type { DayChange } from "./day-change";

/** Every day off of the activity of a row, the earliest first. */
const DAYS_OFF = sql<string[]>`array(
  select ${dormActivityDaysOff.day}::text
  from ${dormActivityDaysOff}
  where ${dormActivityDaysOff.activityId} = ${dormActivities.id}
  order by ${dormActivityDaysOff.day}
)`;

/**
 * What schedule messages change about an activity, by date, with the
 * hours written as hour and minute.
 */
export function dayChangesOf(activityId: AnyColumn) {
  return sql<DayChange[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'day', changed.day,
      'startTime', to_char(changed.start_time, 'HH24:MI'),
      'endTime', to_char(changed.end_time, 'HH24:MI'),
      'isCancelled', changed.is_cancelled,
      'parts', changed.parts
    ) order by changed.day)
    from ${dormDayActivities} as changed
    where changed.activity_id = ${activityId}
  ), '[]')`;
}

/** The names of the study programs of a version, by name. */
const STUDY_PROGRAM_NAMES = sql<string[]>`array(
  select ${studyPrograms.name}
  from ${studyPrograms}
  where ${studyPrograms.id} = any(${dormActivityVersions.studyProgramIds})
  order by ${studyPrograms.name}
)`;

/** The study programs of a version, in the order of their names. */
const STUDY_PROGRAM_IDS = sql<number[]>`array(
  select ${studyPrograms.id}
  from ${studyPrograms}
  where ${studyPrograms.id} = any(${dormActivityVersions.studyProgramIds})
  order by ${studyPrograms.name}
)`;

const ROW = {
  id: dormActivities.id,
  changedAt: dormActivities.changedAt,
  removedFrom: dormActivities.removedFrom,
  shownFrom: dormActivityVersions.shownFrom,
  shownUntil: dormActivityVersions.shownUntil,
  name: dormActivityVersions.name,
  category: dormActivityVersions.category,
  location: dormActivityVersions.location,
  pattern: dormActivityVersions.pattern,
  weekdays: dormActivityVersions.weekdays,
  monthDay: dormActivityVersions.monthDay,
  startsOn: dormActivityVersions.startsOn,
  endsOn: dormActivityVersions.endsOn,
  startTime: dormActivityVersions.startTime,
  endTime: dormActivityVersions.endTime,
  otherHours: dormActivityVersions.otherHours,
  organiser: dormActivityVersions.organiser,
  organiserName: dormActivityVersions.organiserName,
  audience: dormActivityVersions.audience,
  religions: dormActivityVersions.religions,
  studyProgramIds: STUDY_PROGRAM_IDS,
  studyProgramNames: STUDY_PROGRAM_NAMES,
  isRequired: dormActivityVersions.isRequired,
  byFloorCommanders: dormActivityVersions.byFloorCommanders,
  allowsMenstruation: dormActivityVersions.allowsMenstruation,
  allowsGhusl: dormActivityVersions.allowsGhusl,
  lateTypeId: dormActivityVersions.lateTypeId,
  absentTypeId: dormActivityVersions.absentTypeId,
  rundown: dormActivityVersions.rundown,
  daysOff: DAYS_OFF,
  dayChanges: dayChangesOf(dormActivities.id),
};

/** The versions that match, each with its activity, still in no order. */
export function selectVersions(db: Database, condition: SQL | undefined) {
  return db
    .select(ROW)
    .from(dormActivityVersions)
    .innerJoin(
      dormActivities,
      eq(dormActivities.id, dormActivityVersions.activityId),
    )
    .where(condition);
}

type StoredRow = Awaited<ReturnType<typeof selectVersions>>[number];

export function rowOf(stored: StoredRow): ActivityRow {
  const { changedAt, ...row } = stored;
  return {
    ...row,
    startTime: hourAndMinute(row.startTime),
    endTime: hourAndMinute(row.endTime),
    version: versionOf(changedAt),
  };
}

/** The versions that match a condition, by first hour and then by name. */
export async function readVersions(
  db: Database,
  condition: SQL | undefined,
): Promise<ActivityRow[]> {
  const rows = await selectVersions(db, condition).orderBy(
    asc(dormActivityVersions.startTime),
    asc(dormActivityVersions.name),
    asc(dormActivityVersions.id),
  );
  return rows.map(rowOf);
}

/** Mulai, Selesai and Jam lain as a version keeps them, with seconds. */
interface StoredHours {
  startTime: string;
  endTime: string;
  otherHours: OtherHours[];
  dayChanges: DayChange[];
}

/** The hours a stored version held its activity on a day. */
export function storedHoursOn(stored: StoredHours, day: string): Hours {
  return hoursOn(
    {
      startTime: hourAndMinute(stored.startTime),
      endTime: hourAndMinute(stored.endTime),
      otherHours: stored.otherHours,
      dayChanges: stored.dayChanges,
    },
    day,
  );
}
