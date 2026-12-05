// Sample Tahun akademik of this file: 7490 to 7491.
// Sample NIMs of this file: 9990010000 to 9990010099.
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
import { readCommandedFloor } from "./commanded-floor";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/*
 * The residents of these checks are in Semester 2 Penanaman in this
 * period, so they live in the dorm.
 */
const ODD_7490 = {
  startYear: 7490,
  term: "odd",
  startsOn: "7490-08-01",
  endsOn: "7491-01-31",
} as const;
const DAY = "7490-10-12";

/*
 * When the next period begins they move on to Penumbuhan, so they no
 * longer live in the dorm.
 */
const ODD_7491 = {
  startYear: 7491,
  term: "odd",
  startsOn: "7491-08-01",
  endsOn: "7492-01-31",
} as const;

async function addResident(db: Database, nim: string, roomNumber: string) {
  const program = await addTestProgram(db, `Prodi Uji Komandan ${nim}`);
  const studentId = await addTestStudent(db, program, {
    nim,
    name: `Penghuni Uji ${nim}`,
    sex: "male",
    cohortYear: 7490,
    semester: 2,
    stage: 1,
    semesterInStage: 2,
    semesterSetOn: ODD_7490.startsOn,
  });
  const roomId = await addTestRoom(db, {
    dorm: "dana_rakca",
    floor: Number(roomNumber.charAt(0)),
    number: roomNumber,
  });
  await db.insert(dormRoomPlaces).values({ studentId, roomId });
  return studentId;
}

/** Makes `room` the commander room of its floor of Dana Rakca on DAY. */
async function choose(db: Database, room: string) {
  const actor = await addTestActor(db, "Pemilih Uji", ["dorm_manager"]);
  await db.insert(dormFloorCommanderChoices).values({
    dorm: "dana_rakca",
    floor: Number(room.charAt(0)),
    day: DAY,
    room,
    chosenBy: actor.id,
    chosenAt: new Date(),
  });
}

describe("readCommandedFloor", () => {
  it("gives the floor of a Mahasiswa who lives in the commander room of that date", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_7490);
      const studentId = await addResident(db, "9990010001", "434");

      const floor = await readCommandedFloor(
        db,
        { roles: ["student"], studentId },
        DAY,
      );

      expect(floor).toEqual({ dorm: "dana_rakca", floor: 4 });
    });
  });

  it("is null for a resident of another room of the floor until the rotation reaches it, and for an account without the right", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_7490);
      const other = await addResident(db, "9990010002", "431");
      const commander = await addResident(db, "9990010003", "434");
      await choose(db, "434");
      const of = (studentId: string, day: string) =>
        readCommandedFloor(db, { roles: ["student"], studentId }, day);

      expect(await of(commander, DAY)).toEqual({
        dorm: "dana_rakca",
        floor: 4,
      });
      expect(await of(other, DAY)).toBeNull();
      expect(await of(other, daysAfter(DAY, 1))).toEqual({
        dorm: "dana_rakca",
        floor: 4,
      });
      expect(await of(commander, daysAfter(DAY, 1))).toBeNull();
      expect(
        await readCommandedFloor(
          db,
          { roles: ["bam_bphk"], studentId: commander },
          DAY,
        ),
      ).toBeNull();
    });
  });

  it("is null for a resident of floor 1, which has no floor commander", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_7490);
      const studentId = await addResident(db, "9990010005", "131");

      expect(
        await readCommandedFloor(db, { roles: ["student"], studentId }, DAY),
      ).toBeNull();
    });
  });

  it("is null for a commander room's former resident who no longer lives in the dorm", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values([ODD_7490, ODD_7491]);
      const studentId = await addResident(db, "9990010004", "534");
      const nextYear = "7491-10-12";
      await moveStudentsOn(db, nextYear);

      expect(
        await readCommandedFloor(
          db,
          { roles: ["student"], studentId },
          nextYear,
        ),
      ).toBeNull();
    });
  });
});
