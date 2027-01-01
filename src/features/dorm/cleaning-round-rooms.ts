import { and, desc, eq, gte, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormCleaningDuties } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import { readCleaningPlaces } from "./cleaning-place-list";
import { roundStart } from "./cleaning-rolling";
import { type RollingPlans, readRollingPlan } from "./cleaning-rolling-store";
import { type KeptRooms, turnsOfRound } from "./cleaning-turns";
import { readRoomsWithStudents } from "./rooms-with-students";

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

/**
 * The room each place of a dorm is in on `today`, by the place. A place
 * given a start that is yet to come keeps it until then, also one without
 * a duty of the app this round, such as one staff gave by hand.
 */
export async function readHeldRooms(
  db: Database,
  dorm: DormId,
  today: string,
): Promise<KeptRooms> {
  const plan = await readRollingPlan(db, dorm);
  const kept = await readRoundRooms(db, new Map([[dorm, plan]]), today);
  const places = await readCleaningPlaces(db, [dorm]);
  const dormDay = await readDormDay(db, today);
  const rooms = await readRoomsWithStudents(db, dorm, dormDay);
  const turns = turnsOfRound(places, rooms, today, { plan, kept });
  return new Map([...turns].map(([placeId, room]) => [placeId, room.id]));
}
