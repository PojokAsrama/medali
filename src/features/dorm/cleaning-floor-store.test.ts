import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  dormCleaningDuties,
  dormCleaningPlaces,
  dormCleaningRollings,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
  placeTestResident,
} from "@/dorms/test-records";
import { type SentFloor, saveFloorSectors } from "./cleaning-floor-store";
import { floorSeen } from "./cleaning-floor-table";
import { joinCleaningPlaces } from "./cleaning-place-join";
import { readCleaningPlaces } from "./cleaning-place-list";
import { removeCleaningPlace } from "./cleaning-places";
import { readRollingPlan, setRolling } from "./cleaning-rolling-store";
import { makeDailyCleaningDuties } from "./daily-cleaning";
import { readRoomSectors } from "./room-sectors";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * The days, room numbers, NIMs and place names here are used by no other
 * file of checks: two checks that make the duties of one day wait for each
 * other. No academic period runs, so only Pembibitan and Internasional
 * students live in a dorm, in Wismantara.
 */
const DORM = "wismantara_putri" as const;
const MONDAY = "7961-03-06";
const TUESDAY = "7961-03-07";
const WEDNESDAY = "7961-03-08";
const THURSDAY = "7961-03-09";
const NEXT_MONDAY = "7961-03-13";
const NUMBERS = ["AS201", "AS202", "AS203"];
const NAMES = ["Lorong Uji Atur", "Tangga Uji Atur", "Teras Uji Atur"];
const MANAGERS: RoleId[] = [
  "dorm_manager",
  "bam_bphk",
  "bam_household",
  "bam_kabid_sisfo",
];
const READ_ONLY: RoleId[] = ["head_of_unit", "student", "bam_compliance"];

/** Three rooms of floor 2 with one student each, and one without. */
async function addRooms(db: Database): Promise<string[]> {
  const program = await addTestProgram(db, "Prodi Uji Atur");
  const rooms: string[] = [];
  for (const [at, number] of NUMBERS.entries()) {
    const roomId = await addTestRoom(db, { dorm: DORM, number, floor: 2 });
    const studentId = await addTestStudent(db, program, {
      nim: `998244000${at}`,
      name: `Penghuni Uji Atur ${at}`,
      sex: "female",
      isSeedling: true,
    });
    await placeTestResident(db, roomId, studentId);
    rooms.push(roomId);
  }
  await addTestRoom(db, { dorm: DORM, number: "AS204", floor: 2 });
  return rooms;
}

/** The floor as the screen shows it now. */
async function seenIn(db: Database, rooms: string[]): Promise<string> {
  const places = await readCleaningPlaces(db, [DORM]);
  const lived = rooms.map((id) => ({ id, floor: 2, number: "" }));
  return floorSeen({ floor: 2, places, rooms: lived });
}

async function save(
  db: Database,
  rooms: string[],
  names: string[],
  {
    today = TUESDAY,
    role = "dorm_manager" as RoleId,
    ...sent
  }: Partial<SentFloor & { today: string; role: RoleId }> = {},
) {
  const rows = rooms.map((roomId, at) => ({
    roomId,
    placeId: "",
    name: names[at] ?? "",
  }));
  const seen = sent.seen ?? (await seenIn(db, rooms));
  const floor = {
    dorm: DORM,
    floor: "2",
    startsOn: MONDAY,
    rows,
    ...sent,
    seen,
  };
  return saveFloorSectors(db, { roles: [role] }, floor, today);
}

async function startsIn(db: Database) {
  const places = await readCleaningPlaces(db, [DORM]);
  return places.map(({ name, start }) => [
    name,
    start?.firstRoomNumber,
    start?.startsOn,
  ]);
}

/** The place each of the three rooms cleans on a day, once it is made. */
async function dutiesOn(db: Database, day: string) {
  await makeDailyCleaningDuties(db, day);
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
    .where(eq(dormCleaningDuties.day, day));
  return NUMBERS.map(
    (number) => duties.find((duty) => duty.room === number)?.place ?? null,
  );
}

const [LORONG = "", TANGGA = "", TERAS = ""] = NAMES;

describe("saveFloorSectors", () => {
  it.each(MANAGERS)("lets %s give every room a place", async (role) => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);

      const saved = await save(db, rooms, NAMES, { role });

      expect(saved).toEqual({
        ok: true,
        value: { floor: 2, places: 3, startsOn: MONDAY },
      });
      expect(await startsIn(db)).toEqual([
        [LORONG, "AS201", MONDAY],
        [TANGGA, "AS202", MONDAY],
        [TERAS, "AS203", MONDAY],
      ]);
    });
  });

  it.each(READ_ONLY)("refuses %s", async (role) => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);

      expect((await save(db, rooms, NAMES, { role })).ok).toBe(false);
      expect(await startsIn(db)).toEqual([]);
    });
  });

  it("saves nothing unless each room with students has one place of its own", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      const [first = "", second = ""] = rooms;

      const refused = [
        save(db, rooms, [LORONG, TANGGA, ""]),
        save(db, rooms, [LORONG, TANGGA, LORONG]),
        save(db, [first, second], NAMES),
        save(db, [first, second, second], NAMES),
        save(db, rooms, NAMES, { floor: "3" }),
        save(db, rooms, NAMES, { startsOn: NEXT_MONDAY }),
        save(db, rooms, NAMES, { dorm: "rumah" }),
      ];

      for (const saved of refused) expect((await saved).ok).toBe(false);
      expect(await startsIn(db)).toEqual([]);
    });
  });

  it("starts a new order in the next round, and the rooms keep their places until then", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      expect(await dutiesOn(db, WEDNESDAY)).toEqual(NAMES);

      const again = await save(db, rooms, [TERAS, LORONG, "Dapur Uji Atur"], {
        today: WEDNESDAY,
        startsOn: NEXT_MONDAY,
      });

      expect(again.ok).toBe(true);
      const shown = [LORONG, "Dapur Uji Atur", TERAS];
      expect(await dutiesOn(db, THURSDAY)).toEqual(shown);
      expect(await dutiesOn(db, NEXT_MONDAY)).toEqual([
        TERAS,
        LORONG,
        "Dapur Uji Atur",
      ]);
      expect(await startsIn(db)).toHaveLength(3);
    });
  });
});

describe("saveFloorSectors while the floor changes", () => {
  const manager = (db: Database) =>
    addTestActor(db, "Pengelola Uji Atur", ["dorm_manager"]);

  async function idOf(db: Database, name: string): Promise<string> {
    const places = await readCleaningPlaces(db, [DORM]);
    return places.find((place) => place.name === name)?.id ?? "";
  }

  it("refuses a table made before a place was removed, and renames nothing", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      const seen = await seenIn(db, rooms);
      const actor = await manager(db);
      await removeCleaningPlace(db, actor, await idOf(db, TANGGA), TUESDAY);

      const saved = await save(db, rooms, NAMES, { seen });

      expect(saved.ok).toBe(false);
      expect((await startsIn(db)).map(([name]) => name)).toEqual([
        LORONG,
        TERAS,
      ]);
    });
  });

  it("leaves a joined place in the room of the first until the order set starts", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      await dutiesOn(db, TUESDAY);
      const order = [TERAS, LORONG, TANGGA];
      await save(db, rooms, order, { startsOn: NEXT_MONDAY });

      const name = "Gabungan Uji Atur";
      const placeId = await idOf(db, LORONG);
      const otherId = await idOf(db, TANGGA);
      const sent = { placeId, otherId, name };
      const actor = await manager(db);
      expect((await joinCleaningPlaces(db, actor, sent, TUESDAY)).ok).toBe(
        true,
      );

      expect(await dutiesOn(db, WEDNESDAY)).toEqual([name, null, TERAS]);
      expect(await dutiesOn(db, NEXT_MONDAY)).toEqual([TERAS, name, null]);
    });
  });

  it("keeps a place whose duty of today staff gave by hand in its room until the order starts", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      const actor = await manager(db);
      await db.insert(dormCleaningDuties).values({
        day: TUESDAY,
        dorm: DORM,
        placeId: await idOf(db, LORONG),
        roomId: rooms[1] ?? null,
        roomNumber: "AS202",
        createdBy: actor.id,
      });
      await dutiesOn(db, TUESDAY);

      const order = [TERAS, LORONG, TANGGA];
      const saved = await save(db, rooms, order, { startsOn: NEXT_MONDAY });

      expect(saved.ok).toBe(true);
      expect(await dutiesOn(db, WEDNESDAY)).toEqual(NAMES);
      expect(await dutiesOn(db, NEXT_MONDAY)).toEqual(order);
    });
  });
});

describe("setRolling", () => {
  const DAILY = { dorm: DORM, moves: "daily", way: "forward", jump: "1" };
  const manager = (db: Database, role: RoleId = "dorm_manager") =>
    addTestActor(db, `Pengatur Uji ${role}`, [role]);

  it.each(MANAGERS)("lets %s set how the places move", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db, role);

      const saved = await setRolling(db, actor, DAILY, TUESDAY);

      expect(saved.ok).toBe(true);
      expect(await readRollingPlan(db, DORM)).toEqual([
        { startsOn: WEDNESDAY, weekday: null, backward: false, jump: 1 },
      ]);
      expect(await readRollingPlan(db, "dana_rakca")).toEqual([]);
    });
  });

  it.each(READ_ONLY)("refuses %s", async (role) => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db, role);

      expect((await setRolling(db, actor, DAILY, TUESDAY)).ok).toBe(false);
      expect(await readRollingPlan(db, DORM)).toEqual([]);
    });
  });

  it("replaces one still to start, and keeps it on record with who replaced it", async () => {
    await inTestDatabase(async (db) => {
      const actor = await manager(db);
      await setRolling(db, actor, DAILY, TUESDAY);

      const again = { ...DAILY, way: "backward" };
      expect((await setRolling(db, actor, again, TUESDAY)).ok).toBe(true);

      expect(await readRollingPlan(db, DORM)).toEqual([
        { startsOn: WEDNESDAY, weekday: null, backward: true, jump: 1 },
      ]);
      const kept = await db
        .select()
        .from(dormCleaningRollings)
        .where(eq(dormCleaningRollings.dorm, DORM));
      expect(kept.map((each) => each.replacedBy).sort()).toEqual([
        actor.id,
        null,
      ]);
    });
  });

  it("moves the places every day from the day after, going on from where they are", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      const actor = await manager(db);
      expect(await dutiesOn(db, TUESDAY)).toEqual(NAMES);

      await setRolling(db, actor, DAILY, TUESDAY);

      const own = { id: rooms[0] ?? "", dorm: DORM };
      expect(await readRoomSectors(db, own, TUESDAY)).toEqual({
        now: [LORONG],
        next: [TERAS],
        nextOn: WEDNESDAY,
      });
      expect(await dutiesOn(db, WEDNESDAY)).toEqual([TERAS, LORONG, TANGGA]);
      expect(await dutiesOn(db, THURSDAY)).toEqual([TANGGA, TERAS, LORONG]);
      expect(await dutiesOn(db, daysAfter(THURSDAY, 1))).toEqual(NAMES);
    });
  });

  it("brings an order set for the next round forward with it, so no room is left without a place", async () => {
    await inTestDatabase(async (db) => {
      const rooms = await addRooms(db);
      await save(db, rooms, NAMES);
      await dutiesOn(db, TUESDAY);
      const order = [TANGGA, LORONG, TERAS];
      await save(db, rooms, order, { startsOn: NEXT_MONDAY });

      await setRolling(db, await manager(db), DAILY, TUESDAY);

      expect(await dutiesOn(db, WEDNESDAY)).toEqual(order);
    });
  });
});
