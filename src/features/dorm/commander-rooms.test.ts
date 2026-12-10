// Sample Tahun akademik of this file: 7496 to 7497.
// Sample NIMs of this file: 9990060000 to 9990060099.
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import { moveStudentsOn } from "@/academic-periods/move-students-on";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormFloorCommanderChoices,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readFloorCommander, readFloorCommanders } from "./commander-rooms";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * The residents of these checks are in Semester 2 Penanaman in this
 * period, so they live in the dorm.
 */
const ODD_7496 = {
  startYear: 7496,
  term: "odd",
  startsOn: "7496-08-01",
  endsOn: "7497-01-31",
} as const;
/*
 * When the next period begins they move on to Penumbuhan, so they no
 * longer live in the dorm.
 */
const ODD_7497 = {
  startYear: 7497,
  term: "odd",
  startsOn: "7497-08-01",
  endsOn: "7498-01-31",
} as const;
const DAY = "7496-10-12";
const FLOOR_2 = { dorm: "cipta_bakti", floor: 2 } as const;

let nextNim = 1;

/** A resident of Cipta Bakti in each of these rooms of floor 2, and an empty 262. */
async function addFloor(db: Database, numbers: string[]): Promise<void> {
  await db.insert(academicPeriods).values([ODD_7496, ODD_7497]);
  const program = await addTestProgram(db, "Prodi Uji Komandan Bergilir");
  await addTestRoom(db, { number: "262", floor: 2 });
  for (const number of numbers) {
    const nim = `99900600${String(nextNim++).padStart(2, "0")}`;
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      cohortYear: 7496,
      semester: 2,
      stage: 1,
      semesterInStage: 2,
      semesterSetOn: ODD_7496.startsOn,
    });
    const roomId = await addTestRoom(db, { number, floor: 2 });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
  }
}

async function choose(
  db: Database,
  day: string,
  room: string,
  chosenAt: Date = new Date("7496-10-01T01:00:00Z"),
): Promise<void> {
  const actor = await addTestActor(db, `Pemilih ${room}`, ["dorm_manager"]);
  await db.insert(dormFloorCommanderChoices).values({
    ...FLOOR_2,
    day,
    room,
    chosenBy: actor.id,
    chosenAt,
  });
}

async function roomOn(db: Database, day: string): Promise<string | null> {
  return (await readFloorCommander(db, FLOOR_2, day)).room;
}

describe("readFloorCommander", () => {
  it("moves one room with residents a day from the room chosen, skipping an empty room, and back to the first after the last", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["264", "261", "263"]);
      await choose(db, DAY, "263");

      expect(await roomOn(db, DAY)).toBe("263");
      expect(await roomOn(db, daysAfter(DAY, 1))).toBe("264");
      expect(await roomOn(db, daysAfter(DAY, 2))).toBe("261");
      expect(await roomOn(db, daysAfter(DAY, 3))).toBe("263");
      const floor = await readFloorCommander(db, FLOOR_2, DAY);
      expect(floor.rooms).toEqual(["261", "263", "264"]);
    });
  });

  it("starts from the next room with residents when the room chosen has none", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["261", "263"]);
      await choose(db, DAY, "262");

      expect(await roomOn(db, DAY)).toBe("263");
    });
  });

  it("goes on from a later choice, and keeps the earlier one for the days before it", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["261", "263", "264"]);
      await choose(db, DAY, "261");
      await choose(db, daysAfter(DAY, 2), "261");

      expect(await roomOn(db, daysAfter(DAY, 1))).toBe("263");
      expect(await roomOn(db, daysAfter(DAY, 2))).toBe("261");
      expect(await roomOn(db, daysAfter(DAY, 3))).toBe("263");
    });
  });

  it("takes the later of two choices for one floor and day", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["261", "263", "264"]);
      await choose(db, DAY, "264", new Date("7496-10-01T02:00:00Z"));
      await choose(db, DAY, "261", new Date("7496-10-01T01:00:00Z"));

      expect(await roomOn(db, DAY)).toBe("264");
    });
  });

  it("is the only room with residents of a floor whatever was chosen, and none for a floor whose residents no longer live in the dorm", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["265"]);

      expect(await roomOn(db, DAY)).toBe("265");
      await moveStudentsOn(db, "7497-10-12");
      expect(await readFloorCommander(db, FLOOR_2, "7497-10-12")).toEqual({
        floor: FLOOR_2,
        room: null,
        rooms: [],
      });
    });
  });
});

describe("readFloorCommanders", () => {
  it("gives every floor from 2 to 8 of Dana Rakca, then of Cipta Bakti", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db, ["266"]);

      const floors = await readFloorCommanders(db, DAY);

      expect(floors.map(({ floor }) => `${floor.dorm} ${floor.floor}`)).toEqual(
        [
          ...[2, 3, 4, 5, 6, 7, 8].map((floor) => `dana_rakca ${floor}`),
          ...[2, 3, 4, 5, 6, 7, 8].map((floor) => `cipta_bakti ${floor}`),
        ],
      );
      expect(
        floors.find(
          ({ floor }) => floor.floor === 2 && floor.dorm === "cipta_bakti",
        )?.room,
      ).toBe("266");
    });
  });
});
