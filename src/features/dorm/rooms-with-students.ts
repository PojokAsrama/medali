import { and, asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormRoomPlaces, dormRooms, students } from "@/db/schema";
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
