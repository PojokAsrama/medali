import { and, desc, eq, gte, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormCleaningDuties } from "@/db/schema";
import { roundStart } from "./cleaning-rolling";
import type { RollingPlans } from "./cleaning-rolling-store";
import type { KeptRooms } from "./cleaning-turns";

/**
 * The room each place of the dorms of `plans` has had this round, by the
 * duties the app itself made from the day the places last moved to `day`,
 * the last one first. A place stays in it until they move again, also when
 * a room empties or a place is added meanwhile. A duty given by hand
 * counts only for its own date, and a "Pembersihan ulang" belongs to the
 * day it repeats.
 */
export async function readRoundRooms(
  db: Database,
  plans: RollingPlans,
  day: string,
): Promise<KeptRooms> {
  const rounds = [...plans].map(([dorm, plan]) =>
    and(
      eq(dormCleaningDuties.dorm, dorm),
      gte(dormCleaningDuties.day, roundStart(plan, day)),
    ),
  );
  if (rounds.length === 0) return new Map();
  const duties = await db
    .selectDistinctOn([dormCleaningDuties.placeId], {
      placeId: dormCleaningDuties.placeId,
      roomId: dormCleaningDuties.roomId,
    })
    .from(dormCleaningDuties)
    .where(
      and(
        or(...rounds),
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
