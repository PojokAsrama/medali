import { and, asc, eq, isNull } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import {
  dormCleaningDuties,
  dormCleaningPlaces,
  dormRoomPlaces,
  dormRooms,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { assignPlaceDuty, cancelDuty } from "./cleaning-duties";
import { makeDailyCleaningDuties } from "./daily-cleaning";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * No academic period runs on these days, so only Pembibitan and
 * Internasional students live in a dorm, in Wismantara. The days, room
 * numbers, NIMs and place names here are used by no other file of checks:
 * two checks that make the duties of one day wait for each other.
 */
const DORM = "wismantara_putri" as const;
const MONDAY = "7953-03-02";
const TUESDAY = "7953-03-03";
const WEDNESDAY = "7953-03-04";
const OWN_ROOM = "Kamar sendiri";
const ROOM_NUMBERS = ["UH201", "UH202", "UH203"] as const;

interface Setting {
  /** Three rooms of floor 2, each with one student. */
  rooms: Record<(typeof ROOM_NUMBERS)[number], string>;
  /** Lorong starts at UH201 and Tangga at UH202, both on `MONDAY`. */
  lorong: string;
  tangga: string;
}

async function addPlace(db: Database, name: string, firstRoomId: string) {
  const start = { floor: 2, firstRoomId, startsOn: MONDAY };
  const [place] = await db
    .insert(dormCleaningPlaces)
    .values({ dorm: DORM, name: `${name} Uji Harian`, ...start })
    .returning();
  if (!place) throw new Error("The place was not added.");
  return place.id;
}

async function setUp(db: Database): Promise<Setting> {
  const program = await addTestProgram(db, "Prodi Uji Bersih Harian");
  const addLivedIn = async (at: 0 | 1 | 2) => {
    const roomId = await addTestRoom(db, {
      dorm: DORM,
      number: ROOM_NUMBERS[at],
      floor: 2,
    });
    const studentId = await addTestStudent(db, program, {
      nim: `998242000${at}`,
      name: `Penghuni Uji Harian ${at}`,
      isSeedling: true,
    });
    await placeTestResident(db, roomId, studentId);
    return roomId;
  };
  const rooms = {
    UH201: await addLivedIn(0),
    UH202: await addLivedIn(1),
    UH203: await addLivedIn(2),
  };
  return {
    rooms,
    lorong: await addPlace(db, "Lorong", rooms.UH201),
    tangga: await addPlace(db, "Tangga", rooms.UH202),
  };
}

/** Who cleans what on a day, as "UH201 Lorong", by room number. */
async function dutiesOn(db: Database, day: string): Promise<string[]> {
  const duties = await db
    .select({
      room: dormCleaningDuties.roomNumber,
      place: dormCleaningPlaces.name,
    })
    .from(dormCleaningDuties)
    .leftJoin(
      dormCleaningPlaces,
      eq(dormCleaningPlaces.id, dormCleaningDuties.placeId),
    )
    .where(
      and(eq(dormCleaningDuties.day, day), eq(dormCleaningDuties.dorm, DORM)),
    )
    .orderBy(asc(dormCleaningDuties.roomNumber), asc(dormCleaningPlaces.name));
  return duties.map(
    ({ room, place }) =>
      `${room} ${place?.replace(" Uji Harian", "") ?? OWN_ROOM}`,
  );
}

const WEEK_1 = ["UH201 Lorong", "UH202 Tangga", `UH203 ${OWN_ROOM}`];

describe("makeDailyCleaningDuties", () => {
  it("gives every room with students its place for the week, or its own room, made by nobody", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      await makeDailyCleaningDuties(db, MONDAY);

      expect(await dutiesOn(db, MONDAY)).toEqual(WEEK_1);
      const byHand = await db
        .select()
        .from(dormCleaningDuties)
        .where(eq(dormCleaningDuties.day, MONDAY));
      expect(byHand.every((duty) => duty.createdBy === null)).toBe(true);
      expect(byHand.every((duty) => duty.status === "scheduled")).toBe(true);
    });
  });

  it("keeps the places until Minggu, and moves each to the next room on Senin", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);
      for (let after = 0; after <= 7; after += 1) {
        await makeDailyCleaningDuties(db, daysAfter(MONDAY, after));
      }

      for (let after = 1; after < 7; after += 1) {
        expect(await dutiesOn(db, daysAfter(MONDAY, after))).toEqual(WEEK_1);
      }
      expect(await dutiesOn(db, daysAfter(MONDAY, 7))).toEqual([
        `UH201 ${OWN_ROOM}`,
        "UH202 Lorong",
        "UH203 Tangga",
      ]);
    });
  });

  it("makes the duties of a day once: one staff cancel or change afterwards stays so", async () => {
    await inTestDatabase(async (db) => {
      const { rooms, lorong } = await setUp(db);
      const actor = await addTestActor(db, "Pengelola Uji Harian", [
        "dorm_manager",
      ]);
      await makeDailyCleaningDuties(db, TUESDAY);
      const [duty] = await db
        .select({ id: dormCleaningDuties.id })
        .from(dormCleaningDuties)
        .where(eq(dormCleaningDuties.placeId, lorong));
      const cancelled = await cancelDuty(db, actor, duty?.id ?? "", TUESDAY);
      expect(cancelled.ok).toBe(true);
      await makeDailyCleaningDuties(db, TUESDAY);
      const without = ["UH202 Tangga", `UH203 ${OWN_ROOM}`];
      expect(await dutiesOn(db, TUESDAY)).toEqual(without);

      const sent = { placeId: lorong, roomId: rooms.UH203, day: TUESDAY };
      expect((await assignPlaceDuty(db, actor, sent, TUESDAY)).ok).toBe(true);
      await makeDailyCleaningDuties(db, TUESDAY);
      await makeDailyCleaningDuties(db, WEDNESDAY);

      expect(await dutiesOn(db, TUESDAY)).toEqual([
        "UH202 Tangga",
        "UH203 Lorong",
        `UH203 ${OWN_ROOM}`,
      ]);
      expect(await dutiesOn(db, WEDNESDAY)).toEqual(WEEK_1);
    });
  });

  it("keeps a duty given by hand for a day to come, and gives the room left out its own room", async () => {
    await inTestDatabase(async (db) => {
      const { rooms, lorong } = await setUp(db);
      const actor = await addTestActor(db, "Pengelola Uji Harian", [
        "bam_bphk",
      ]);
      const sent = { placeId: lorong, roomId: rooms.UH203, day: WEDNESDAY };
      expect((await assignPlaceDuty(db, actor, sent, MONDAY)).ok).toBe(true);

      await makeDailyCleaningDuties(db, WEDNESDAY);

      expect(await dutiesOn(db, WEDNESDAY)).toEqual([
        `UH201 ${OWN_ROOM}`,
        "UH202 Tangga",
        "UH203 Lorong",
      ]);
    });
  });

  it("moves only the place of a room that emptied in the middle of a week, and gives an empty room nothing", async () => {
    await inTestDatabase(async (db) => {
      const { rooms } = await setUp(db);
      await makeDailyCleaningDuties(db, MONDAY);
      await db
        .delete(dormRoomPlaces)
        .where(eq(dormRoomPlaces.roomId, rooms.UH202));

      await makeDailyCleaningDuties(db, TUESDAY);

      expect(await dutiesOn(db, MONDAY)).toEqual(WEEK_1);
      expect(await dutiesOn(db, TUESDAY)).toEqual([
        "UH201 Lorong",
        "UH203 Tangga",
      ]);
    });
  });

  it("gives a place added in the middle of a week to the room without one", async () => {
    await inTestDatabase(async (db) => {
      const { rooms } = await setUp(db);
      await makeDailyCleaningDuties(db, MONDAY);
      await addPlace(db, "Dapur", rooms.UH201);

      await makeDailyCleaningDuties(db, TUESDAY);

      expect(await dutiesOn(db, TUESDAY)).toEqual([
        "UH201 Lorong",
        "UH202 Tangga",
        "UH203 Dapur",
      ]);
    });
  });

  it("makes nothing for a day gone by, and leaves out a place without a floor and a removed one", async () => {
    await inTestDatabase(async (db) => {
      const { lorong, tangga } = await setUp(db);
      const actor = await addTestActor(db, "Pengelola Uji Harian", [
        "dorm_manager",
      ]);
      const unset = { floor: null, firstRoomId: null, startsOn: null };
      await db
        .update(dormCleaningPlaces)
        .set(unset)
        .where(eq(dormCleaningPlaces.id, lorong));
      await db
        .update(dormCleaningPlaces)
        .set({
          removedFrom: TUESDAY,
          deletedAt: new Date(),
          deletedBy: actor.id,
        })
        .where(eq(dormCleaningPlaces.id, tangga));

      await makeDailyCleaningDuties(db, TUESDAY);

      expect(await dutiesOn(db, MONDAY)).toEqual([]);
      expect(await dutiesOn(db, TUESDAY)).toEqual(
        ROOM_NUMBERS.map((number) => `${number} ${OWN_ROOM}`),
      );
    });
  });

  it("keeps the number of the room with a duty, also once the room is removed", async () => {
    await inTestDatabase(async (db) => {
      const { rooms } = await setUp(db);
      await makeDailyCleaningDuties(db, MONDAY);
      await db
        .delete(dormRoomPlaces)
        .where(eq(dormRoomPlaces.roomId, rooms.UH203));
      await db.delete(dormRooms).where(eq(dormRooms.id, rooms.UH203));

      const [kept] = await db
        .select()
        .from(dormCleaningDuties)
        .where(
          and(
            eq(dormCleaningDuties.day, MONDAY),
            isNull(dormCleaningDuties.roomId),
          ),
        );
      expect(kept?.roomNumber).toBe("UH203");
    });
  });
});
