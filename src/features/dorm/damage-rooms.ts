import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormRooms } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";

/** The rooms of a dorm, by floor and number, as the report form offers them. */
export function readDamageRooms(db: Database, dorm: DormId) {
  return db
    .select({ floor: dormRooms.floor, number: dormRooms.number })
    .from(dormRooms)
    .where(eq(dormRooms.dorm, dorm))
    .orderBy(asc(dormRooms.floor), asc(dormRooms.number));
}
