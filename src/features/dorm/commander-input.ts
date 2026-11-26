import { isDay } from "@/db/is-day";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderDormOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { CHOICE_INCOMPLETE } from "./commander-messages";

/*
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** "Ganti" as the form sends it: nothing in it is trusted. */
export interface SentCommanderChoice {
  dorm: string;
  floor: string;
  day: string;
  room: string;
}

export interface CommanderChoice {
  floor: CommandedFloor;
  day: string;
  /** The number of the room chosen. */
  room: string;
}

const ROOM_LIMIT = 20;

function floorOf(sent: SentCommanderChoice): CommandedFloor | null {
  const dorm = commanderDormOf(sent.dorm);
  const floor = COMMANDER_FLOORS.find((each) => String(each) === sent.floor);
  if (dorm === null || floor === undefined) return null;
  return { dorm, floor };
}

/**
 * Checks "Ganti" as sent: a floor with floor commanders, a date and a
 * room number. Whether the date may be changed and the room has
 * residents on the floor is decided where it is saved.
 */
export function parseCommanderChoice(
  sent: SentCommanderChoice,
): Parsed<CommanderChoice> {
  const floor = floorOf(sent);
  const room = sent.room.trim();
  const isWhole =
    floor !== null &&
    isDay(sent.day) &&
    room !== "" &&
    room.length <= ROOM_LIMIT;
  if (!isWhole) return CHOICE_INCOMPLETE;
  return { ok: true, value: { floor, day: sent.day, room } };
}
