import { and, desc, eq, inArray, lte, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Database } from "@/db/connect";
import {
  dormFloorCommanderChoices,
  dormRoomPlaces,
  dormRooms,
  students,
} from "@/db/schema";
import { readDormCohorts } from "@/dorms/dorm-cohorts";
import {
  COMMANDER_DORMS,
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderFloorOf,
  type FixedRoom,
  inRoomOrder,
  ROTATION_START,
  rotatedRoom,
  startRoomOf,
} from "@/dorms/floor-commanders";
import { dormInSql, isPlaceRoomOf } from "@/dorms/resident-condition";

/** One floor with floor commanders, and its commander room on a day. */
export interface FloorCommander {
  floor: CommandedFloor;
  /** The commander room, or null for a floor with no room with residents. */
  room: string | null;
  /** The rooms of the floor with residents on the day, in number order. */
  rooms: string[];
}

function keyOf(floor: CommandedFloor): string {
  return `${floor.dorm} ${floor.floor}`;
}

/** For the `where` of a read of a table with a dorm and a floor: that floor only. */
function onFloor(
  table: { dorm: AnyPgColumn; floor: AnyPgColumn },
  floor: CommandedFloor | null,
): SQL | undefined {
  if (floor === null) return undefined;
  return and(eq(table.dorm, floor.dorm), eq(table.floor, floor.floor));
}

/**
 * The numbers of the rooms with residents on `day` on each floor with
 * floor commanders, or on `floor` only, by the rule of who lives in which
 * dorm. A place left behind in another dorm does not count.
 */
async function readOccupiedRooms(
  db: Database,
  day: string,
  floor: CommandedFloor | null,
): Promise<Map<string, string[]>> {
  const dormCohorts = (await readDormCohorts(db, day)) ?? [];
  const dorm = dormInSql(dormCohorts);
  const rows = await db
    .selectDistinct({
      dorm: dormRooms.dorm,
      floor: dormRooms.floor,
      number: dormRooms.number,
    })
    .from(students)
    .innerJoin(dormRoomPlaces, eq(dormRoomPlaces.studentId, students.id))
    .innerJoin(
      dormRooms,
      and(eq(dormRooms.id, dormRoomPlaces.roomId), isPlaceRoomOf(dorm)),
    )
    .where(
      and(
        inArray(dormRooms.dorm, [...COMMANDER_DORMS]),
        onFloor(dormRooms, floor),
      ),
    );
  const rooms = new Map<string, string[]>();
  for (const row of rows) {
    const commanded = commanderFloorOf(row);
    if (commanded === null) continue;
    const key = keyOf(commanded);
    rooms.set(key, [...(rooms.get(key) ?? []), row.number]);
  }
  return rooms;
}

/**
 * The room chosen last on or before `day` for each floor, or for `floor`
 * only: of two for one day, the later one.
 */
async function readChosenRooms(
  db: Database,
  day: string,
  floor: CommandedFloor | null,
): Promise<Map<string, FixedRoom>> {
  const chosen = dormFloorCommanderChoices;
  const rows = await db
    .selectDistinctOn([chosen.dorm, chosen.floor], {
      dorm: chosen.dorm,
      floor: chosen.floor,
      day: chosen.day,
      room: chosen.room,
    })
    .from(chosen)
    .where(and(lte(chosen.day, day), onFloor(chosen, floor)))
    .orderBy(
      chosen.dorm,
      chosen.floor,
      desc(chosen.day),
      desc(chosen.chosenAt),
    );
  const rooms = new Map<string, FixedRoom>();
  for (const row of rows) {
    const commanded = commanderFloorOf(row);
    if (commanded === null) continue;
    rooms.set(keyOf(commanded), { day: row.day, room: row.room });
  }
  return rooms;
}

function commanderOf(
  floor: CommandedFloor,
  occupied: Map<string, string[]>,
  chosen: Map<string, FixedRoom>,
  day: string,
): FloorCommander {
  const key = keyOf(floor);
  const start = { day: ROTATION_START, room: startRoomOf(floor) };
  const fixed = chosen.get(key) ?? start;
  const rooms = inRoomOrder(occupied.get(key) ?? []);
  return { floor, room: rotatedRoom(fixed, rooms, day), rooms };
}

/**
 * The commander room of every floor with floor commanders on `day`, the
 * day on campus: Dana Rakca, then Cipta Bakti, each from floor 2 to 8.
 */
export async function readFloorCommanders(
  db: Database,
  day: string,
): Promise<FloorCommander[]> {
  const [occupied, chosen] = await Promise.all([
    readOccupiedRooms(db, day, null),
    readChosenRooms(db, day, null),
  ]);
  return COMMANDER_DORMS.flatMap((dorm) =>
    COMMANDER_FLOORS.map((floor) =>
      commanderOf({ dorm, floor }, occupied, chosen, day),
    ),
  );
}

/** The commander room of one floor on `day`, with the rooms that have residents. */
export async function readFloorCommander(
  db: Database,
  floor: CommandedFloor,
  day: string,
): Promise<FloorCommander> {
  // One after the other, as this is read inside a save's transaction too.
  const occupied = await readOccupiedRooms(db, day, floor);
  const chosen = await readChosenRooms(db, day, floor);
  return commanderOf(floor, occupied, chosen, day);
}
