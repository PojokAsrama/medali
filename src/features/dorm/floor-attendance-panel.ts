import { type CampusMoment, campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { readCommandedFloor } from "./commanded-floor";
import { readParticipants } from "./count-participants";
import { readStoredCount } from "./count-store";
import { hasStarted, type Participant } from "./count-view";
import { readDailyActivities } from "./daily-activities";
import { readKeptFloor } from "./floor-attendance-store";
import {
  type FloorPanelView,
  floorResidents,
  presentIn,
} from "./floor-attendance-view";

async function panelOf(
  db: Database,
  activity: ActivityRow,
  floor: CommandedFloor,
  residents: Participant[],
  day: string,
): Promise<FloorPanelView> {
  const stored = await readStoredCount(db, activity.id, day);
  const kept = await readKeptFloor(db, stored?.id ?? null, floor);
  // A floor not filled yet starts with nobody ticked.
  const presentIds =
    kept === null ? [] : presentIn(stored?.marks ?? {}, residents);
  return { kind: "open", activity, floor, day, residents, presentIds, kept };
}

/**
 * "Presensi lantai" of one floor at one activity on `day`, as staff who
 * may fill any floor see it in "Penghitungan kehadiran": by the same
 * rules of the date and the start time as a commander's.
 */
export async function readFloorPanel(
  db: Database,
  activity: ActivityRow,
  floor: CommandedFloor,
  day: string,
  now: CampusMoment,
): Promise<FloorPanelView> {
  if (day !== now.day) return { kind: "not_its_day", activity, floor };
  if (!hasStarted({ ...activity, day }, now)) {
    return { kind: "not_started", activity, floor };
  }
  const participants = await readParticipants(db, activity, day);
  const residents = floorResidents(participants, floor);
  return panelOf(db, activity, floor, residents, day);
}

/**
 * "Presensi lantai" for a floor commander: one for each of today's
 * activities whose attendance the floor commanders count, with its
 * participants who live on their own floor once it has started. None for an
 * account that commands no floor today.
 */
export async function readFloorPanels(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  moment: Date,
): Promise<FloorPanelView[]> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const floor = await readCommandedFloor(db, account, now.day);
  if (floor === null) return [];
  const today = await readDailyActivities(db, now.day);
  const activities = today.filter((activity) => activity.byFloorCommanders);
  if (activities.length === 0) return [];

  const panels: FloorPanelView[] = [];
  for (const row of activities) {
    const activity = heldOn(row, now.day);
    if (!hasStarted({ ...activity, day: now.day }, now)) {
      panels.push({ kind: "not_started", activity, floor });
      continue;
    }
    // Each activity has its own Agama peserta and Prodi peserta.
    const participants = await readParticipants(db, activity, now.day);
    const residents = floorResidents(participants, floor);
    panels.push(await panelOf(db, activity, floor, residents, now.day));
  }
  return panels;
}
