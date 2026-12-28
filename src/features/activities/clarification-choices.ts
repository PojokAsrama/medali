import { and, desc } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  activityClarifications,
  activitySchedules,
  ppksActivities,
} from "@/db/schema";
import { OF_CLARIFICATION, OF_KEPT_SCHEDULE } from "./clarification-rows";
import { OF_SCHEDULE, ofLevel } from "./list-schedules";
import { choiceWords, type ScheduleChoice } from "./verification-choices";

/**
 * The schedules of a tahap, or of every tahap when `stage` is null, that
 * have at least one clarification of any status, the newest first.
 */
export async function readClarifiedSchedules(
  db: Database,
  stage: number | null,
): Promise<ScheduleChoice[]> {
  const schedules = await db
    .selectDistinct({
      id: activitySchedules.id,
      startsOn: activitySchedules.startsOn,
      name: ppksActivities.name,
      semester: ppksActivities.semester,
    })
    .from(activityClarifications)
    .innerJoin(activitySchedules, OF_CLARIFICATION)
    .innerJoin(ppksActivities, OF_SCHEDULE)
    .where(and(OF_KEPT_SCHEDULE, ofLevel(stage)))
    .orderBy(desc(activitySchedules.startsOn), desc(activitySchedules.id));
  return schedules.map(({ id, startsOn, name, semester }) => ({
    id,
    words: choiceWords(startsOn, name, semester),
  }));
}
