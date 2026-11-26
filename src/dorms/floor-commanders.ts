import type { DormId } from "./dorms";

/*
 * The floor commanders of the trial of attendance by floor. Read by the
 * screen parts in the browser too, so nothing here may take from the
 * database code.
 */

/** The dorms that have floor commanders. */
export const COMMANDER_DORMS = ["dana_rakca", "cipta_bakti"] as const;

export type CommanderDorm = (typeof COMMANDER_DORMS)[number];

/**
 * The rooms whose residents are floor commanders, by dorm: one on each
 * floor from 2 to 8. Fixed for the trial; no screen changes it.
 */
export const COMMANDER_ROOMS: Record<CommanderDorm, readonly string[]> = {
  cipta_bakti: ["212", "312", "413", "512", "612", "712", "812"],
  dana_rakca: ["235", "334", "434", "534", "634", "734", "835"],
};

/** One floor of one dorm with floor commanders. */
export interface CommandedFloor {
  dorm: CommanderDorm;
  floor: number;
}

const FLOOR_DIGIT = /^[1-8]/;

/** The floor of a room: the first digit of its number, or null for none. */
export function floorOfRoom(number: string): number | null {
  if (!FLOOR_DIGIT.test(number)) return null;
  return Number(number.charAt(0));
}

function commanderDormOf(dorm: DormId): CommanderDorm | null {
  return COMMANDER_DORMS.find((each) => each === dorm) ?? null;
}

/**
 * The floor a resident of this room commands, or null when the room is
 * not a commander room of its dorm, or there is no room.
 */
export function commandedFloor(
  room: { dorm: DormId; number: string } | null,
): CommandedFloor | null {
  if (room === null) return null;
  const dorm = commanderDormOf(room.dorm);
  if (dorm === null) return null;
  if (!COMMANDER_ROOMS[dorm].includes(room.number)) return null;
  const floor = floorOfRoom(room.number);
  if (floor === null) return null;
  return { dorm, floor };
}

/** Whether a resident lives in a room on this floor of this dorm. */
export function isOnFloor(
  resident: { dorm: DormId; room: string | null },
  floor: CommandedFloor,
): boolean {
  if (resident.dorm !== floor.dorm || resident.room === null) return false;
  return floorOfRoom(resident.room) === floor.floor;
}
