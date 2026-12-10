import { campusDay } from "@/academic-periods/campus-day";
import { readRunningPeriod } from "@/academic-periods/stored-periods";
import type { Database } from "@/db/connect";
import type { DormDay } from "./resident-condition";

/**
 * The day the dorm rule is read on: the day given, today when none is.
 * Null when no academic period runs that day, so that only Internasional
 * and Pembibitan students are residents then.
 */
export async function readDormDay(
  db: Database,
  day: string = campusDay(),
): Promise<DormDay> {
  const period = await readRunningPeriod(db, day);
  return period ? day : null;
}
