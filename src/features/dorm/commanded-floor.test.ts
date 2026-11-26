// Sample Tahun akademik of this file: 7490 to 7491.
// Sample NIMs of this file: 9990010000 to 9990010099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormRoomPlaces } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readCommandedFloor } from "./commanded-floor";

const inTestDatabase = withTestDatabase();

/* Angkatan 7490 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7490 = {
  startYear: 7490,
  term: "odd",
  startsOn: "7490-08-01",
  endsOn: "7491-01-31",
} as const;
const DAY = "7490-10-12";

/* A year later the same angkatan is in semester 3, so it no longer lives in the dorm. */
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
  });
  const roomId = await addTestRoom(db, {
    dorm: "dana_rakca",
    floor: Number(roomNumber.charAt(0)),
    number: roomNumber,
  });
  await db.insert(dormRoomPlaces).values({ studentId, roomId });
  return studentId;
}

describe("readCommandedFloor", () => {
  it("gives the floor of a Mahasiswa who lives in a commander room", async () => {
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

  it("is null for a resident of another room, and for an account without the right", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values(ODD_7490);
      const other = await addResident(db, "9990010002", "431");
      const commander = await addResident(db, "9990010003", "734");

      expect(
        await readCommandedFloor(
          db,
          { roles: ["student"], studentId: other },
          DAY,
        ),
      ).toBeNull();
      expect(
        await readCommandedFloor(
          db,
          { roles: ["bam_bphk"], studentId: commander },
          DAY,
        ),
      ).toBeNull();
    });
  });

  it("is null for a commander room's former resident who no longer lives in the dorm", async () => {
    await inTestDatabase(async (db) => {
      await db.insert(academicPeriods).values([ODD_7490, ODD_7491]);
      const studentId = await addResident(db, "9990010004", "534");
      const nextYear = "7491-10-12";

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
