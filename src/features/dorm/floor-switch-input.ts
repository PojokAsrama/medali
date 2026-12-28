import { isDay } from "@/db/is-day";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderDormOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { SWITCH_INCOMPLETE } from "./floor-switch-messages";

/** "Nyalakan" or "Matikan" as the form sends it: nothing in it is trusted. */
export interface SentFloorSwitch {
  dorm: string;
  floor: string;
  /** "on" or "off". */
  state: string;
  opensOn: string;
}

export interface FloorSwitchChange {
  floor: CommandedFloor;
  /** The first day the floor is open; null to turn it off. */
  opensOn: string | null;
}

/** Checks a change as sent. Whether the date may be picked is decided where it is saved. */
export function parseFloorSwitch(
  sent: SentFloorSwitch,
): Parsed<FloorSwitchChange> {
  const dorm = commanderDormOf(sent.dorm);
  const floor = COMMANDER_FLOORS.find((each) => String(each) === sent.floor);
  if (dorm === null || floor === undefined) return SWITCH_INCOMPLETE;
  const where = { dorm, floor };
  if (sent.state === "off") {
    return { ok: true, value: { floor: where, opensOn: null } };
  }
  if (sent.state !== "on" || !isDay(sent.opensOn)) return SWITCH_INCOMPLETE;
  return { ok: true, value: { floor: where, opensOn: sent.opensOn } };
}
