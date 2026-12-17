import { and, desc, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { mondayOf } from "@/academic-periods/weekdays";
import type { Database } from "@/db/connect";
import { dormCleaningDuties } from "@/db/schema";
import type { DormId } from "@/dorms/dorms";
import type { KeptRooms } from "./cleaning-turns";

/**
 * The room each place of some dorms has had this week, by the duties the
 * app itself made from Senin to `day`, the last one first. A place stays
 * in it until Minggu, also when a room empties or a place is added
 * meanwhile. A duty given by hand counts only for its own date, and a
 * "Pembersihan ulang" belongs to the day it repeats.
 */
export async function readWeekRooms(
  db: Database,
  dorms: readonly DormId[],
  day: string,
): Promise<KeptRooms> {
  const duties = await db
    .selectDistinctOn([dormCleaningDuties.placeId], {
      placeId: dormCleaningDuties.placeId,
      roomId: dormCleaningDuties.roomId,
    })
    .from(dormCleaningDuties)
    .where(
      and(
        inArray(dormCleaningDuties.dorm, [...dorms]),
        gte(dormCleaningDuties.day, mondayOf(day)),
        lte(dormCleaningDuties.day, day),
        isNotNull(dormCleaningDuties.placeId),
        isNull(dormCleaningDuties.createdBy),
      ),
    )
    .orderBy(dormCleaningDuties.placeId, desc(dormCleaningDuties.day));
  const rooms = new Map<string, string>();
  for (const { placeId, roomId } of duties) {
    if (placeId !== null && roomId !== null) rooms.set(placeId, roomId);
  }
  return rooms;
}
