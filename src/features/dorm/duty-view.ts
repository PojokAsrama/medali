import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  COMMANDER_DORMS,
  COMMANDER_FLOORS,
  type CommandedFloor,
  isOnFloor,
} from "@/dorms/floor-commanders";
import {
  WORSHIP_GROUP_RELIGIONS,
  type WorshipGroup,
} from "@/dorms/worship-groups";
import { heldOn } from "./activity-days";
import { type ActivityRow, isFilledByKerohanian } from "./activity-row";
import { readParticipants } from "./count-participants";
import { chosenActivity } from "./count-view";
import { readDailyActivities } from "./daily-activities";
import { readFloorPanel } from "./floor-attendance-panel";
import type { FloorPanelView } from "./floor-attendance-view";
import { readReasonSight } from "./reason-sight";
import { isDutyFloor, readDutyGroup, readWorshipFill } from "./worship-reach";

/** What the officer of today picked in the address. */
export interface DutyPick {
  activityId: string | null;
  floor: CommandedFloor | null;
}

/** "Anda petugas Kerohanian hari ini". */
export interface DutyView {
  group: WorshipGroup;
  day: string;
  activities: ActivityRow[];
  /** The activity opened; null when there is none to fill. */
  activity: ActivityRow | null;
  /** The floors the officer fills at that activity. */
  floors: CommandedFloor[];
  panel: FloorPanelView | null;
}

async function dutyFloors(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  group: WorshipGroup,
  day: string,
): Promise<CommandedFloor[]> {
  const floors: CommandedFloor[] = [];
  for (const dorm of COMMANDER_DORMS) {
    for (const floor of COMMANDER_FLOORS) {
      const each = { dorm, floor };
      if (await isDutyFloor(db, account, group, each, day)) floors.push(each);
    }
  }
  return floors;
}

function isSameFloor(a: CommandedFloor, b: CommandedFloor | null): boolean {
  return b !== null && a.dorm === b.dorm && a.floor === b.floor;
}

/** Null for an account that is not on duty today. */
export async function readDutyView(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  pick: DutyPick,
  moment: Date,
): Promise<DutyView | null> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const group = await readDutyGroup(db, account, now.day);
  if (group === null) return null;
  const today = await readDailyActivities(db, now.day);
  const religions = WORSHIP_GROUP_RELIGIONS[group];
  const activities = today
    .filter(isFilledByKerohanian)
    .filter(
      (activity) =>
        activity.religions.length === 0 ||
        activity.religions.some((religion) => religions.includes(religion)),
    )
    .map((activity) => heldOn(activity, now.day));
  const chosen = chosenActivity(activities, pick.activityId, now.day, now);
  const nothing = { group, day: now.day, activities, floors: [], panel: null };
  if (chosen === null) return { ...nothing, activity: null };
  const activity = heldOn(chosen, now.day);
  const open = await dutyFloors(db, account, group, now.day);
  const participants = await readParticipants(db, activity, now.day, religions);
  const floors = open.filter((floor) =>
    participants.some((participant) => isOnFloor(participant, floor)),
  );
  const only = floors.length === 1 ? floors[0] : undefined;
  const floor = floors.find((each) => isSameFloor(each, pick.floor)) ?? only;
  if (floor === undefined) return { ...nothing, activity, floors };
  const fill = await readWorshipFill(db, account, floor, now.day);
  const sight = await readReasonSight(db, account, now.day);
  const panel = await readFloorPanel(
    db,
    activity,
    floor,
    now.day,
    now,
    fill.dutySeesReasons ? { dorms: sight.dorms, floor } : sight,
    fill.religions,
  );
  return { ...nothing, activity, floors, panel };
}
