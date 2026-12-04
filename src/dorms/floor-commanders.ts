import { daysBetween } from "@/academic-periods/days-between";
import type { DormReach } from "@/auth/access";
import type { DormId } from "./dorms";

/*
 * The floor commanders of the attendance by floor, and the rule by which
 * the commander room of a floor moves each day. Read by the screen parts
 * in the browser too, so nothing here may take from the database code.
 */

/** The dorms that have floor commanders. */
export const COMMANDER_DORMS = ["dana_rakca", "cipta_bakti"] as const;

export type CommanderDorm = (typeof COMMANDER_DORMS)[number];

/** The floors that have a floor commander, in each of those dorms. */
export const COMMANDER_FLOORS = [2, 3, 4, 5, 6, 7, 8] as const;

/** The day the commander rooms start moving, from `COMMANDER_ROOMS`. */
export const ROTATION_START = "2026-11-26";

/**
 * The commander rooms of `ROTATION_START`, by dorm: one on each floor
 * from 2 to 8. No screen changes them.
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

/** One floor with floor commanders, and its commander room on a day. */
export interface FloorCommander {
  floor: CommandedFloor;
  /** The commander room, or null for a floor with no room with residents. */
  room: string | null;
  /** The rooms of the floor with residents on the day, in number order. */
  rooms: string[];
}

/** A room a floor's rotation goes on from: a start room, or one chosen. */
export interface FixedRoom {
  day: string;
  room: string;
}

const FLOOR_DIGIT = /^[1-8]/;

/** The floor of a room: the first digit of its number, or null for none. */
export function floorOfRoom(number: string): number | null {
  if (!FLOOR_DIGIT.test(number)) return null;
  return Number(number.charAt(0));
}

export function commanderDormOf(dorm: string): CommanderDorm | null {
  return COMMANDER_DORMS.find((each) => each === dorm) ?? null;
}

/**
 * The dorms with floor commanders an account may act on the floors of:
 * both, only `livedIn`, the dorm its own student lives in on the day,
 * when that is one of them, or none.
 */
export function commanderDormsReached(
  reach: DormReach,
  livedIn: DormId | null,
): readonly CommanderDorm[] {
  if (reach === "every_dorm") return COMMANDER_DORMS;
  if (reach === "none" || livedIn === null) return [];
  const dorm = commanderDormOf(livedIn);
  return dorm === null ? [] : [dorm];
}

function isCommanderFloor(floor: number): boolean {
  return COMMANDER_FLOORS.some((each) => each === floor);
}

/**
 * The floor with floor commanders a room is on, or null for a room on
 * another floor or in another dorm, or no room.
 */
export function commanderFloorOf(
  room: { dorm: DormId; floor: number } | null,
): CommandedFloor | null {
  if (room === null) return null;
  const dorm = commanderDormOf(room.dorm);
  if (dorm === null || !isCommanderFloor(room.floor)) return null;
  return { dorm, floor: room.floor };
}

/** The commander room of a floor on `ROTATION_START`. */
export function startRoomOf(floor: CommandedFloor): string {
  const room = COMMANDER_ROOMS[floor.dorm].find(
    (number) => floorOfRoom(number) === floor.floor,
  );
  if (room === undefined) throw new Error("A floor has no start room.");
  return room;
}

function compareRooms(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true });
}

/** Room numbers in number order: 29 before 201, 201 before 201A. */
export function inRoomOrder(numbers: readonly string[]): string[] {
  return [...numbers].sort(compareRooms);
}

/**
 * The commander room of a floor on `day`: from the room fixed last, one
 * room a day through `rooms`, the rooms of the floor with residents on
 * that day, in number order and back to the first after the last. A
 * fixed room without residents gives the next room that has them. Null
 * for a floor with no room with residents.
 */
export function rotatedRoom(
  fixed: FixedRoom,
  rooms: readonly string[],
  day: string,
): string | null {
  const ordered = inRoomOrder(rooms);
  if (ordered.length === 0) return null;
  const next = ordered.findIndex((room) => compareRooms(room, fixed.room) >= 0);
  const first = next === -1 ? 0 : next;
  const steps = first + daysBetween(fixed.day, day);
  const place = ((steps % ordered.length) + ordered.length) % ordered.length;
  return ordered[place] ?? null;
}

/** Whether a resident lives in a room on this floor of this dorm. */
export function isOnFloor(
  resident: { dorm: DormId; room: string | null },
  floor: CommandedFloor,
): boolean {
  if (resident.dorm !== floor.dorm || resident.room === null) return false;
  return floorOfRoom(resident.room) === floor.floor;
}
