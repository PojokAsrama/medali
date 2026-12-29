import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  type CommanderDorm,
  isOnFloor,
} from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import { type ActivityRow, isFilledByKonsumsi } from "./activity-row";
import { readParticipants } from "./count-participants";
import { readStoredCount } from "./count-store";
import { chosenActivity } from "./count-view";
import { readDailyActivities } from "./daily-activities";
import { readFloorPanel } from "./floor-attendance-panel";
import { readKeptFloor } from "./floor-attendance-store";
import type { FloorPanelView } from "./floor-attendance-view";
import { NO_SIGHT } from "./floor-choices";
import { isFloorOpen } from "./floor-switches";
import { readMealDutyDorm } from "./meal-reach";

/** What the officer of today picked in the address. */
export interface MealDutyPick {
  activityId: string | null;
  floor: CommandedFloor | null;
}

export interface MealDutyFloor {
  floor: CommandedFloor;
  isSaved: boolean;
}

/** "Anda petugas Konsumsi hari ini". */
export interface MealDutyView {
  dorm: CommanderDorm;
  activities: ActivityRow[];
  /** The meal opened; null when there is none to fill. */
  activity: ActivityRow | null;
  /** The switched-on floors of the dorm at that meal. */
  floors: MealDutyFloor[];
  panel: FloorPanelView | null;
}

/** Null for an account that is not on duty today. */
export async function readMealDutyView(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  pick: MealDutyPick,
  moment: Date,
): Promise<MealDutyView | null> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const dorm = await readMealDutyDorm(db, account, now.day);
  if (dorm === null) return null;
  const today = await readDailyActivities(db, now.day);
  const activities = today
    .filter(isFilledByKonsumsi)
    .map((activity) => heldOn(activity, now.day));
  const chosen = chosenActivity(activities, pick.activityId, now.day, now);
  const nothing = { dorm, activities, floors: [], panel: null };
  if (chosen === null) return { ...nothing, activity: null };
  const activity = heldOn(chosen, now.day);
  const participants = await readParticipants(db, activity, now.day);
  const stored = await readStoredCount(db, activity.id, now.day);
  const floors: MealDutyFloor[] = [];
  for (const number of COMMANDER_FLOORS) {
    const floor = { dorm, floor: number };
    if (!participants.some((each) => isOnFloor(each, floor))) continue;
    if (!(await isFloorOpen(db, floor, now.day))) continue;
    const kept = await readKeptFloor(db, stored?.id ?? null, floor);
    floors.push({ floor, isSaved: kept !== null });
  }
  const open =
    floors.find(
      ({ floor }) =>
        floor.dorm === pick.floor?.dorm && floor.floor === pick.floor.floor,
    ) ?? floors[0];
  if (open === undefined) return { ...nothing, activity };
  const panel = await readFloorPanel(
    db,
    activity,
    open.floor,
    now.day,
    now,
    NO_SIGHT,
    "every_religion",
  );
  return { ...nothing, activity, floors, panel };
}
