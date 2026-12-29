import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  COMMANDER_DORMS,
  COMMANDER_FLOORS,
  type CommandedFloor,
  isOnFloor,
} from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { readParticipants } from "./count-participants";
import { chosenActivity } from "./count-view";
import { readDailyActivities } from "./daily-activities";
import {
  type GuardPerson,
  isGuardOf,
  PICK_FROM,
  readGuard,
} from "./dorm-guards";
import { readFloorPanel } from "./floor-attendance-panel";
import {
  type FloorPanelView,
  floorRooms,
  presentWords,
} from "./floor-attendance-view";
import { FLOOR_CHOICE_WORDS, type FloorChoices } from "./floor-choices";

/** What the Jaga picked in the address. */
export interface GuardPick {
  activityId: string | null;
  floor: CommandedFloor | null;
}

/**
 * One floor as the Jaga reads it. Only words are kept, so no screen part
 * can hold why a resident is Izin.
 */
export type GuardFloor =
  | { kind: "not_started" }
  | {
      kind: "open";
      floor: CommandedFloor;
      /** Null for a floor not saved yet. */
      present: string | null;
      savedBy: string | null;
      savedAt: Date | null;
      rooms: {
        room: string;
        residents: { id: string; name: string; word: string }[];
      }[];
    };

/** "Jaga asrama hari ini". */
export interface GuardView {
  day: string;
  activities: ActivityRow[];
  /** The activity opened; null when there is none. */
  activity: ActivityRow | null;
  /** The floors of both dorms with participants at that activity. */
  floors: CommandedFloor[];
  floor: GuardFloor | null;
  /** Jaga besok: who is appointed, and whether this Jaga may pick now. */
  tomorrow: { day: string; guard: GuardPerson | null; mayPick: boolean };
}

const EVERY_FLOOR: CommandedFloor[] = COMMANDER_DORMS.flatMap((dorm) =>
  COMMANDER_FLOORS.map((floor) => ({ dorm, floor })),
);

function shownFloor(panel: FloorPanelView): GuardFloor {
  if (panel.kind !== "open") return { kind: "not_started" };
  const { floor, residents, kept } = panel;
  const choices: FloorChoices = panel.choices;
  const wordOf = (id: string) => {
    const choice = choices[id];
    return choice === undefined ? "Belum diisi" : FLOOR_CHOICE_WORDS[choice];
  };
  return {
    kind: "open",
    floor,
    present: kept === null ? null : presentWords(residents, choices),
    savedBy: kept?.savedBy ?? null,
    savedAt: kept?.savedAt ?? null,
    rooms: floorRooms(residents).map(({ room, residents: inRoom }) => ({
      room,
      residents: inRoom.map(({ id, name }) => ({
        id,
        name,
        word: wordOf(id),
      })),
    })),
  };
}

function isSameFloor(a: CommandedFloor, b: CommandedFloor | null): boolean {
  return b !== null && a.dorm === b.dorm && a.floor === b.floor;
}

/**
 * Presensi lantai of every floor of both dorms at today's activities, to
 * read only. Null for an account that is not the Jaga of today.
 */
export async function readGuardView(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  pick: GuardPick,
  moment: Date,
): Promise<GuardView | null> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  if (!(await isGuardOf(db, account, now.day))) return null;
  const today = await readDailyActivities(db, now.day);
  const activities = today
    .filter((activity) => activity.byFloorCommanders)
    .map((activity) => heldOn(activity, now.day));
  const chosen = chosenActivity(activities, pick.activityId, now.day, now);
  const next = daysAfter(now.day, 1);
  const appointed = await readGuard(db, next);
  const tomorrow = {
    day: next,
    guard: appointed,
    mayPick: appointed === null && now.time >= PICK_FROM,
  };
  const nothing = {
    day: now.day,
    activities,
    floors: [],
    floor: null,
    tomorrow,
  };
  if (chosen === null) return { ...nothing, activity: null };
  const activity = heldOn(chosen, now.day);
  const participants = await readParticipants(db, activity, now.day);
  const floors = EVERY_FLOOR.filter((floor) =>
    participants.some((participant) => isOnFloor(participant, floor)),
  );
  const picked = floors.find((each) => isSameFloor(each, pick.floor));
  if (picked === undefined) return { ...nothing, activity, floors };
  // No dorm and no floor of its own: Haid and Mandi wajib leave as Izin.
  const panel = await readFloorPanel(
    db,
    activity,
    picked,
    now.day,
    now,
    { dorms: [], floor: null },
    "every_religion",
  );
  return { ...nothing, activity, floors, floor: shownFloor(panel) };
}
