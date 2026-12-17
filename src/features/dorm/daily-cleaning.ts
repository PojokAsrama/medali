import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { mondayOf } from "@/academic-periods/weekdays";
import type { Database } from "@/db/connect";
import {
  dormCleaningDays,
  dormCleaningDuties,
  dormCleaningPlaces,
  dormRooms,
} from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import { DORM_IDS, type DormId } from "@/dorms/dorms";
import { readDaysOff } from "./cleaning-breaks";
import { DUTY_SHOWN, PLACE_OF_DUTY } from "./cleaning-schedule";
import { type TurnPlace, turnsOfWeek } from "./cleaning-turns";
import { readWeekRooms } from "./cleaning-week-rooms";
import {
  type RoomWithStudents,
  readRoomsWithStudents,
} from "./rooms-with-students";

/** A duty to make: a room with its place, or null for its own room. */
interface DutyToMake {
  placeId: string | null;
  room: RoomWithStudents;
}

/**
 * The dorms whose duties of a day are still to be made. A dorm where
 * cleaning is off is left out and not marked, so a "Libur" ended the same
 * day still gives its duties.
 */
async function dormsToMake(db: Database, day: string): Promise<DormId[]> {
  const made = await db
    .select({ dorm: dormCleaningDays.dorm })
    .from(dormCleaningDays)
    .where(eq(dormCleaningDays.day, day));
  const left = DORM_IDS.filter(
    (dorm) => !made.some((each) => each.dorm === dorm),
  );
  if (left.length === 0) return left;
  const daysOff = await readDaysOff(db, left, day);
  return left.filter((dorm) => !daysOff.has(dorm));
}

/**
 * Marks the duties of a dorm as made on a day. Of two requests at the same
 * moment the second waits here until the first is done, then finds the
 * mark and gets false.
 */
async function markDay(
  tx: Database,
  dorm: DormId,
  day: string,
): Promise<boolean> {
  const marked = await tx
    .insert(dormCleaningDays)
    .values({ dorm, day })
    .onConflictDoNothing()
    .returning({ dorm: dormCleaningDays.dorm });
  return marked.length > 0;
}

/**
 * The places of a dorm that are not removed, held until the duties are
 * made, so none is given to a room by hand or removed meanwhile.
 */
async function holdPlaces(tx: Database, dorm: DormId): Promise<TurnPlace[]> {
  const places = await tx
    .select({
      id: dormCleaningPlaces.id,
      floor: dormCleaningPlaces.floor,
      firstRoomId: dormCleaningPlaces.firstRoomId,
      startsOn: dormCleaningPlaces.startsOn,
    })
    .from(dormCleaningPlaces)
    .where(
      and(
        eq(dormCleaningPlaces.dorm, dorm),
        isNull(dormCleaningPlaces.deletedAt),
      ),
    )
    .orderBy(asc(dormCleaningPlaces.id))
    .for("key share");
  return places.map(({ id, floor, firstRoomId, startsOn }) => ({
    id,
    start:
      floor === null || startsOn === null
        ? null
        : { floor, firstRoomId, startsOn },
  }));
}

/**
 * The rooms with students of a dorm, held after the places, in the order
 * every change holds them, so none is removed while it gets a duty.
 */
async function holdRooms(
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

/** The duties of a dorm on a day that staff or a repeat gave already. */
async function readGiven(tx: Database, dorm: DormId, day: string) {
  return tx
    .select({
      placeId: dormCleaningDuties.placeId,
      roomId: dormCleaningDuties.roomId,
    })
    .from(dormCleaningDuties)
    .leftJoin(dormCleaningPlaces, PLACE_OF_DUTY)
    .where(
      and(
        eq(dormCleaningDuties.dorm, dorm),
        eq(dormCleaningDuties.day, day),
        DUTY_SHOWN,
      ),
    );
}

/**
 * What is to be made: each place that has no duty that day yet, in the
 * room whose turn it is, then "Kamar sendiri" for every room still
 * without a duty.
 */
async function dutiesToMake(
  tx: Database,
  dorm: DormId,
  day: string,
): Promise<DutyToMake[]> {
  const places = await holdPlaces(tx, dorm);
  const rooms = await holdRooms(tx, dorm, day);
  const given = await readGiven(tx, dorm, day);
  const weekRooms = await readWeekRooms(tx, [dorm], day);
  const turns = turnsOfWeek(places, rooms, mondayOf(day), weekRooms);
  const shared = [...turns]
    .filter(([placeId]) => !given.some((duty) => duty.placeId === placeId))
    .map(([placeId, room]): DutyToMake => ({ placeId, room }));
  const busy = new Set([
    ...given.map((duty) => duty.roomId),
    ...shared.map((duty) => duty.room.id),
  ]);
  const own = rooms
    .filter((room) => !busy.has(room.id))
    .map((room): DutyToMake => ({ placeId: null, room }));
  return [...shared, ...own];
}

async function makeDutiesOf(
  tx: Database,
  dorm: DormId,
  day: string,
): Promise<void> {
  if (!(await markDay(tx, dorm, day))) return;
  const duties = await dutiesToMake(tx, dorm, day);
  if (duties.length === 0) return;
  await tx
    .insert(dormCleaningDuties)
    .values(
      duties.map(({ placeId, room }) => ({
        day,
        dorm,
        placeId,
        roomId: room.id,
        roomNumber: room.number,
      })),
    )
    .onConflictDoNothing();
}

/**
 * Gives every room with students of every dorm its cleaning duty of a
 * day, the day on campus: its place for the week, or its own room when
 * the floor has no place for it. Once a dorm is done it is marked for
 * that day, so its duties are made once, also by two requests at the same
 * moment, and what staff change or cancel afterwards stays as they left
 * it. A duty given by hand before, and a "Pembersihan ulang", keep their
 * place that day. Only the day itself is made, so no day gone by is
 * written again, and none in a dorm where cleaning is off that day.
 *
 * Called before anything is shown to someone who is signed in, as moving
 * the students on is, so the duties are there the first time the app is
 * used from 00.00 WIB on, without anyone pressing a button. Every other
 * time it is one small read that finds nothing to do.
 */
export async function makeDailyCleaningDuties(
  db: Database,
  day: string = campusDay(),
): Promise<void> {
  for (const dorm of await dormsToMake(db, day)) {
    await db.transaction((tx) => makeDutiesOf(tx, dorm, day));
  }
}
