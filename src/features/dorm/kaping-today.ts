import { campusDay } from "@/academic-periods/campus-day";
import type { Database } from "@/db/connect";
import type { DormId } from "@/dorms/dorms";
import { hasCompanions } from "./companion-dorms";
import { kapingDay } from "./kaping-schedule";
import { readDayTeams, readKapingMembers } from "./kaping-store";

/**
 * The names of the Kaping in charge today in a dorm, for its residents.
 * None for a dorm without kakak pendamping.
 */
export async function readInChargeToday(
  db: Database,
  dorm: DormId | null,
  today: string = campusDay(),
): Promise<string[]> {
  if (dorm === null || !hasCompanions(dorm)) return [];
  const [members, dayTeams] = await Promise.all([
    readKapingMembers(db),
    readDayTeams(db, today, today),
  ]);
  return kapingDay(today, members, dayTeams)
    .inCharge.filter((one) => one.dorm === dorm)
    .map(({ name }) => name);
}
