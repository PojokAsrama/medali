import { daysAfter } from "@/academic-periods/days-after";
import { COMMANDER_DORMS } from "@/dorms/floor-commanders";
import type { Database } from "./connect";
import { dormFloorAttendanceSwitches } from "./schema";
import { sampleAccount } from "./seed-dorm-leaves";

/** The floor that is on in the sample data, in both dorms with a switch. */
const SAMPLE_OPEN_FLOOR = 2;

/** How many days before today it was turned on. */
const OPEN_FOR_DAYS = 7;

/**
 * Turns one floor of each dorm on a week before `today`, by the sample
 * Pengelola Asrama, so its residents send the photos of their cleaning
 * and the duties of the days before give proposals.
 */
export async function addSampleFloorSwitches(
  db: Database,
  today: string,
): Promise<void> {
  const opensOn = daysAfter(today, -OPEN_FOR_DAYS);
  const changedBy = await sampleAccount(db, "dorm_manager");
  await db.insert(dormFloorAttendanceSwitches).values(
    COMMANDER_DORMS.map((dorm) => ({
      dorm,
      floor: SAMPLE_OPEN_FLOOR,
      opensOn,
      changedBy,
      changedAt: new Date(`${opensOn}T00:00:00+07:00`),
    })),
  );
}
