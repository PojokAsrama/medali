import { and, eq, gt, gte, isNull, lte, or, type SQL } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import { dormActivities, dormActivityVersions } from "@/db/schema";
import { heldOn, takingPlaceOn } from "./activity-days";
import { readVersions } from "./activity-reads";
import type { ActivityRow } from "./activity-row";
import { DAYS_IN_WEEK, mondayOf } from "./activity-week";
import { changeOn } from "./day-change";

/** The versions shown for a day from `first` to `last`. */
function shownIn(first: string, last: string): SQL | undefined {
  return and(
    or(
      isNull(dormActivityVersions.shownFrom),
      lte(dormActivityVersions.shownFrom, last),
    ),
    or(
      isNull(dormActivityVersions.shownUntil),
      gte(dormActivityVersions.shownUntil, first),
    ),
  );
}

/** The versions whose Berlaku mulai and Berlaku sampai hold such a day. */
function validIn(first: string, last: string): SQL | undefined {
  return and(
    lte(dormActivityVersions.startsOn, last),
    or(
      isNull(dormActivityVersions.endsOn),
      gte(dormActivityVersions.endsOn, first),
    ),
  );
}

/** The activities not removed, or removed only from a later day on. */
function keptOn(day: string): SQL | undefined {
  return or(
    isNull(dormActivities.removedFrom),
    gt(dormActivities.removedFrom, day),
  );
}

/**
 * The dorm activities of one day, by their first hour: Jadwal harian. The
 * database gives the versions that can take place on the day, and the
 * rule of `takesPlaceOn` decides which of them do. A day gone by shows
 * each activity as the version of that day held it, also one that was
 * removed since.
 */
export async function readDailyActivities(
  db: Database,
  day: string,
): Promise<ActivityRow[]> {
  const rows = await readVersions(
    db,
    and(shownIn(day, day), validIn(day, day), keptOn(day)),
  );
  // Each row keeps its own Mulai and Selesai, and only the change of the day.
  return takingPlaceOn(rows, day).map((row) => {
    const change = changeOn(row.dayChanges, day);
    return { ...row, dayChanges: change ? [change] : [] };
  });
}

/**
 * The versions that can take place in the week of a day, Senin to
 * Minggu: Mingguan. Which day each does is decided by the rule of
 * `takesPlaceOn`, as for one day.
 */
export async function readWeekActivities(
  db: Database,
  day: string,
): Promise<ActivityRow[]> {
  const monday = mondayOf(day);
  const sunday = daysAfter(monday, DAYS_IN_WEEK - 1);
  return readVersions(
    db,
    and(shownIn(monday, sunday), validIn(monday, sunday), keptOn(monday)),
  );
}

/**
 * One activity as Jadwal harian shows it on a day, with the hours of that
 * day, or null when it does not take place on that day.
 */
export async function readActivityOn(
  db: Database,
  activityId: string,
  day: string,
): Promise<ActivityRow | null> {
  const rows = await readVersions(
    db,
    and(
      eq(dormActivityVersions.activityId, activityId),
      shownIn(day, day),
      validIn(day, day),
      keptOn(day),
    ),
  );
  const [held] = takingPlaceOn(rows, day);
  return held ? heldOn(held, day) : null;
}
