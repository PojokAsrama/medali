import { and, eq, gte, inArray, isNotNull, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormActivityVersions, dormAttendanceCounts } from "@/db/schema";
import { heldOn, takesPlaceOn } from "./activity-days";
import { readVersions } from "./activity-reads";
import type { ActivityRow } from "./activity-row";
import {
  type ByMark,
  firstProposedDay,
  isTimeToPropose,
} from "./violation-proposal";

/** An activity on a day whose marks may be proposed as violations now. */
export interface ProposingCount {
  countId: string;
  day: string;
  activityName: string;
  startTime: string;
  endTime: string;
  /** The keys of "Pelanggaran bila telat" and "... bila tidak hadir". */
  typeIds: ByMark<string>;
}

/** The announced counts of today and the 7 days before it. */
function readRecentCounts(db: Database, now: Date, countIds?: string[]) {
  return db
    .select({
      id: dormAttendanceCounts.id,
      activityId: dormAttendanceCounts.activityId,
      day: dormAttendanceCounts.day,
    })
    .from(dormAttendanceCounts)
    .where(
      and(
        isNotNull(dormAttendanceCounts.announcedAt),
        gte(dormAttendanceCounts.day, firstProposedDay(now)),
        countIds && inArray(dormAttendanceCounts.id, countIds),
      ),
    );
}

/** The versions of the activities filled by floor with a type to propose. */
function readProposingVersions(
  db: Database,
  activityIds: string[],
): Promise<ActivityRow[]> {
  return readVersions(
    db,
    and(
      inArray(dormActivityVersions.activityId, activityIds),
      eq(dormActivityVersions.byFloorCommanders, true),
      or(
        isNotNull(dormActivityVersions.lateTypeId),
        isNotNull(dormActivityVersions.absentTypeId),
      ),
    ),
  );
}

/**
 * The counts of today and the 7 days before it whose marks may be
 * proposed at `now`, among `countIds` when given: the activity is filled
 * by floor, took place on that day as its version of then says, has a
 * type for Telat or Tidak hadir, and started 60 minutes ago or more.
 */
export async function readProposingCounts(
  db: Database,
  now: Date,
  countIds?: string[],
): Promise<ProposingCount[]> {
  const counts = await readRecentCounts(db, now, countIds);
  if (counts.length === 0) return [];
  const activityIds = new Set(counts.map((each) => each.activityId));
  const versions = await readProposingVersions(db, [...activityIds]);
  const proposing: ProposingCount[] = [];
  for (const { id, activityId, day } of counts) {
    const version = versions.find(
      (each) => each.id === activityId && takesPlaceOn(each, day),
    );
    if (version === undefined) continue;
    const { name, startTime, endTime } = heldOn(version, day);
    if (!isTimeToPropose({ day, startTime }, now)) continue;
    proposing.push({
      countId: id,
      day,
      activityName: name,
      startTime,
      endTime,
      typeIds: { late: version.lateTypeId, absent: version.absentTypeId },
    });
  }
  return proposing;
}
