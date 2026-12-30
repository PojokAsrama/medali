import { and, asc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormRoomPlaces, dormRooms, students } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { type DormDay, takesRoomIn } from "@/dorms/resident-condition";

/** A room with students: only such a room holds a cleaning place. */
export interface RoomWithStudents {
  id: string;
  floor: number;
  number: string;
}

/**
 * The rooms of a dorm with at least one student who lives there as a
 * resident, by floor and number. A room with only kakak pendamping, or
 * with nobody, is left out.
 */
export async function readRoomsWithStudents(
  db: Database,
  dorm: DormId,
  dormDay: DormDay,
): Promise<RoomWithStudents[]> {
  return db
    .selectDistinct({
      id: dormRooms.id,
      floor: dormRooms.floor,
      number: dormRooms.number,
    })
    .from(dormRooms)
    .innerJoin(dormRoomPlaces, eq(dormRoomPlaces.roomId, dormRooms.id))
    .innerJoin(students, eq(students.id, dormRoomPlaces.studentId))
    .where(and(eq(dormRooms.dorm, dorm), takesRoomIn(dorm, dormDay)))
    .orderBy(asc(dormRooms.floor), asc(dormRooms.number));
}

/**
 * The rooms with students of a dorm on a day, held until the change ends.
 * Taken after the places, in the order every change holds them, so none
 * is removed meanwhile.
 */
export async function holdRoomsWithStudents(
  tx: Database,
  dorm: DormId,
  day: string,
): Promise<RoomWithStudents[]> {
  const rooms = await readRoomsWithStudents(
    tx,
    dorm,
    await readDormDay(tx, day),
  );
  if (rooms.length === 0) return [];
  const ids = rooms.map((room) => room.id);
  const held = await tx
    .select({ id: dormRooms.id })
    .from(dormRooms)
    .where(inArray(dormRooms.id, ids))
    .orderBy(asc(dormRooms.id))
    .for("key share");
  const kept = new Set(held.map((room) => room.id));
  return rooms.filter((room) => kept.has(room.id));
}

/** The rooms with students of each of these dorms, by dorm. */
export async function readRoomsWithStudentsOf(
  db: Database,
  dorms: readonly DormId[],
  dormDay: DormDay,
): Promise<Map<DormId, RoomWithStudents[]>> {
  const found = await Promise.all(
    dorms.map((dorm) => readRoomsWithStudents(db, dorm, dormDay)),
  );
  return new Map(dorms.map((dorm, at) => [dorm, found[at] ?? []]));
}
