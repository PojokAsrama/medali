import { type SQL, sql } from "drizzle-orm";
import { dormCleaningBreaks, dormCleaningDuties } from "@/db/schema";

/**
 * Whether cleaning is turned off in the dorm of a duty on its day. A
 * "Libur" ended before that day does not count, and one ended later still
 * does. For the `where` of a read or a change of the duties.
 */
export const DUTY_ON_DAY_OFF: SQL = sql`exists (select 1 from ${dormCleaningBreaks} where ${dormCleaningBreaks.dorm} = ${dormCleaningDuties.dorm} and ${dormCleaningBreaks.startsOn} <= ${dormCleaningDuties.day} and ${dormCleaningBreaks.endsOn} >= ${dormCleaningDuties.day} and (${dormCleaningBreaks.removedFrom} is null or ${dormCleaningBreaks.removedFrom} > ${dormCleaningDuties.day}))`;
