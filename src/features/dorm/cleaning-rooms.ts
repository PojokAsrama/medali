import type { Database } from "@/db/connect";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import type { DormDay } from "@/dorms/resident-condition";
import { readRooms } from "./room-list";

/** A room that has residents today, which can be given a cleaning duty. */
export interface OccupiedRoom {
  id: string;
  number: string;
  /** The number Ploting kamar shows for the room today. */
  residents: number;
}

/**
 * The rooms of a dorm that someone lives in, by floor and number. A room
 * with no one in it gets no duty.
 */
export async function readOccupiedRooms(
  db: Database,
  dorm: DormId,
  dormDay: DormDay,
): Promise<OccupiedRoom[]> {
  const rooms = await readRooms(db, dorm, dormDay);
  return rooms
    .filter((room) => room.taken > 0)
    .map(({ id, number, taken }) => ({ id, number, residents: taken }));
}

/**
 * The occupied rooms of each dorm asked for, counted on a day, today when
 * none is given. While no academic period runs only Internasional and
 * Pembibitan students count as residents, as on Ploting kamar.
 */
export async function readOccupiedRoomsOf(
  db: Database,
  dorms: readonly DormId[],
  day?: string,
): Promise<Map<DormId, OccupiedRoom[]>> {
  const dormDay = await readDormDay(db, day);
  const found = await Promise.all(
    dorms.map((dorm) => readOccupiedRooms(db, dorm, dormDay)),
  );
  return new Map(dorms.map((dorm, at) => [dorm, found[at] ?? []]));
}
