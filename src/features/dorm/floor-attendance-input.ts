import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderDormOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { COUNT_INCOMPLETE, distinctIds, VERSION } from "./count-input";

/*
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** "Presensi lantai" as the form sends it: nothing in it is trusted. */
export interface SentFloorAttendance {
  activityId: string;
  day: string;
  dorm: string;
  floor: string;
  /** Which save of the floor the form was opened on. */
  version: string;
  /** The residents ticked Hadir. */
  presentIds: string[];
}

export interface FloorAttendanceInput {
  activityId: string;
  day: string;
  floor: CommandedFloor;
  /**
   * Which save of the floor the form was opened on, counted from 1, or
   * `NOT_COUNTED_YET` for a floor not filled then.
   */
  version: number;
  /** Those ticked Hadir; every other resident of the floor is Tidak hadir. */
  presentIds: string[];
}

/** A floor with floor commanders, from 2 to 8, of a dorm that has them. */
function floorOf(sent: SentFloorAttendance): CommandedFloor | null {
  const dorm = commanderDormOf(sent.dorm);
  const floor = COMMANDER_FLOORS.find((each) => String(each) === sent.floor);
  if (dorm === null || floor === undefined) return null;
  return { dorm, floor };
}

/**
 * Checks "Presensi lantai" as sent: the activity, the day, the floor and
 * the version are what the form holds, and each one ticked Hadir is a
 * key, once. Whether the floor is the sender's own, and whether each one
 * ticked lives on it, is decided where it is saved.
 */
export function parseFloorAttendance(
  sent: SentFloorAttendance,
): Parsed<FloorAttendanceInput> {
  const floor = floorOf(sent);
  const present = distinctIds(sent.presentIds);
  const isWhole =
    isUuid(sent.activityId) &&
    isDay(sent.day) &&
    VERSION.test(sent.version) &&
    floor !== null &&
    present !== null;
  if (!isWhole) return COUNT_INCOMPLETE;
  return {
    ok: true,
    value: {
      activityId: sent.activityId,
      day: sent.day,
      floor,
      version: Number(sent.version),
      presentIds: [...present],
    },
  };
}
