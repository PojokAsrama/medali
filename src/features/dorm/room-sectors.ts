import { daysAfter } from "@/academic-periods/days-after";
import { mondayOf } from "@/academic-periods/weekdays";
import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { readCleaningPlaces } from "./cleaning-place-list";
import { type Turns, turnsOfWeek } from "./cleaning-turns";
import { readWeekRooms } from "./cleaning-week-rooms";
import { readRoomsWithStudents } from "./rooms-with-students";

/**
 * The places a room holds this week and next week, by name. None means
 * its own room; two are for a floor with more places than rooms.
 */
export interface RoomSectors {
  thisWeek: string[];
  nextWeek: string[];
}

const DAYS_IN_WEEK = 7;

/**
 * The places of a room for the week of `today`, the day on campus, and
 * the week after, as things stand now: a room that empties or a place
 * that is added before Senin still changes next week.
 */
export async function readRoomSectors(
  db: Database,
  room: { id: string; dorm: DormId },
  today: string,
): Promise<RoomSectors> {
  const [places, rooms, weekRooms] = await Promise.all([
    readCleaningPlaces(db, [room.dorm]),
    readDormDay(db, today).then((dormDay) =>
      readRoomsWithStudents(db, room.dorm, dormDay),
    ),
    readWeekRooms(db, [room.dorm], today),
  ]);
  const monday = mondayOf(today);
  const nextMonday = daysAfter(monday, DAYS_IN_WEEK);
  const namesIn = (turns: Turns) =>
    places
      .filter((place) => turns.get(place.id)?.id === room.id)
      .map((place) => place.name);
  return {
    thisWeek: namesIn(turnsOfWeek(places, rooms, monday, weekRooms)),
    nextWeek: namesIn(turnsOfWeek(places, rooms, nextMonday)),
  };
}
