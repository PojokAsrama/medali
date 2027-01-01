import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { readCleaningPlaces } from "./cleaning-place-list";
import { nextRound } from "./cleaning-rolling";
import { readRollingPlan } from "./cleaning-rolling-store";
import { readRoundRooms } from "./cleaning-round-rooms";
import { type Turns, turnsOfRound } from "./cleaning-turns";
import { readRoomsWithStudents } from "./rooms-with-students";

/**
 * The places a room holds now and after the next move, by name. None
 * means its own room; two are for a floor with more places than rooms.
 */
export interface RoomSectors {
  now: string[];
  next: string[];
  /** The day of the next move. */
  nextOn: string;
}

/**
 * The places of a room on `today`, the day on campus, and after the next
 * move, as things stand now: a room that empties or a place that is added
 * before then still changes the next ones.
 */
export async function readRoomSectors(
  db: Database,
  room: { id: string; dorm: DormId },
  today: string,
): Promise<RoomSectors> {
  const plan = await readRollingPlan(db, room.dorm);
  const [places, rooms, kept] = await Promise.all([
    readCleaningPlaces(db, [room.dorm]),
    readDormDay(db, today).then((dormDay) =>
      readRoomsWithStudents(db, room.dorm, dormDay),
    ),
    readRoundRooms(db, new Map([[room.dorm, plan]]), today),
  ]);
  const nextOn = nextRound(plan, today);
  const namesIn = (turns: Turns) =>
    places
      .filter((place) => turns.get(place.id)?.id === room.id)
      .map((place) => place.name);
  return {
    now: namesIn(turnsOfRound(places, rooms, today, { plan, kept })),
    next: namesIn(turnsOfRound(places, rooms, nextOn, { plan })),
    nextOn,
  };
}
