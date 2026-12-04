import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderDormOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { COUNT_INCOMPLETE, distinctIds, VERSION } from "./count-input";
import type { FloorChoices } from "./floor-choices";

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
  /** The residents chosen Hadir. */
  presentIds: string[];
  /** The residents chosen Telat. */
  lateIds: string[];
  /** The residents chosen Haid and Mandi wajib. */
  menstruationIds: string[];
  ghuslIds: string[];
  /** The residents left at Izin: a kept Haid or Mandi wajib not shown as which. */
  excusedIds: string[];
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
  /**
   * Those chosen Hadir, Telat, Haid, Mandi wajib and Izin, each once in
   * all; every other resident of the floor is Tidak hadir.
   */
  presentIds: string[];
  lateIds: string[];
  menstruationIds: string[];
  ghuslIds: string[];
  excusedIds: string[];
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
 * the version are what the form holds, and each one chosen Hadir, Telat,
 * Haid or Mandi wajib is a key, once in all. Whether the activity and the
 * resident allow Haid or Mandi wajib is decided where it is saved. Whether the floor is the sender's own, and whether each one
 * ticked lives on it, is decided where it is saved.
 */
export function parseFloorAttendance(
  sent: SentFloorAttendance,
): Parsed<FloorAttendanceInput> {
  const floor = floorOf(sent);
  const present = distinctIds(sent.presentIds);
  const chosen = distinctIds([
    ...sent.presentIds,
    ...sent.lateIds,
    ...sent.menstruationIds,
    ...sent.ghuslIds,
    ...sent.excusedIds,
  ]);
  const isWhole =
    isUuid(sent.activityId) &&
    isDay(sent.day) &&
    VERSION.test(sent.version) &&
    floor !== null &&
    present !== null &&
    chosen !== null;
  if (!isWhole) return COUNT_INCOMPLETE;
  return {
    ok: true,
    value: {
      activityId: sent.activityId,
      day: sent.day,
      floor,
      version: Number(sent.version),
      presentIds: [...present],
      lateIds: [...sent.lateIds],
      menstruationIds: [...sent.menstruationIds],
      ghuslIds: [...sent.ghuslIds],
      excusedIds: [...sent.excusedIds],
    },
  };
}

/** The choice of each resident the form sent one for. */
export function choicesSent(
  input: Pick<
    FloorAttendanceInput,
    "presentIds" | "lateIds" | "menstruationIds" | "ghuslIds" | "excusedIds"
  >,
): FloorChoices {
  const choices: FloorChoices = {};
  for (const id of input.presentIds) choices[id] = "present";
  for (const id of input.lateIds) choices[id] = "late";
  for (const id of input.menstruationIds) choices[id] = "menstruation";
  for (const id of input.ghuslIds) choices[id] = "ghusl";
  for (const id of input.excusedIds) choices[id] = "excused";
  return choices;
}
