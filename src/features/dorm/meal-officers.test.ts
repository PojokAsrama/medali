// Sample Tahun akademik of this file: 8818 to 8818.
// Sample NIMs of this file: 9990096500 to 9990096599.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormRoomPlaces } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readMealOfficerPanel } from "./meal-officer-view";
import {
  addMealDuty,
  addMealStaff,
  copyMealDuties,
  NOT_A_RESIDENT,
  NOT_MEAL_MANAGER,
  readMealDutyStudents,
  removeMealStaff,
} from "./meal-officers";
import { addTestActor } from "./test-records";
import { NOT_STAFF, PAST_DUTY } from "./worship-officers";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 8818,
  term: "odd",
  startsOn: "8818-08-01",
  endsOn: "8819-01-31",
} as const;
const YESTERDAY = "8818-10-11";
const TODAY = "8818-10-12";
const TOMORROW = "8818-10-13";
// 12:00 on campus.
const MOMENT = new Date("8818-10-12T05:00:00Z");
const DONE = { ok: true, value: null };

async function addRecords(db: Database) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Petugas Makan");
  const roomId = await addTestRoom(db, {
    dorm: "dana_rakca",
    floor: 3,
    number: "379",
    capacity: 12,
  });
  const student = (nim: string, stage = 1) =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      cohortYear: 8818,
      stage,
    });
  const resident = await student("9990096501");
  await db.insert(dormRoomPlaces).values({ studentId: resident, roomId });
  return {
    resident,
    // In Penumbuhan: lives in no dorm.
    outsider: await student("9990096502", 2),
    konsumsi: await addTestActor(db, "Konsumsi Uji", ["bam_catering"]),
    spiritual: await addTestActor(db, "Rohani Uji", ["bam_spiritual"]),
  };
}

describe("the daily officers of Konsumsi", () => {
  it("are managed only by their managers, and only residents join", async () => {
    await inTestDatabase(async (db) => {
      const { resident, outsider, konsumsi, spiritual } = await addRecords(db);
      expect(await addMealStaff(db, spiritual, resident, MOMENT)).toEqual(
        NOT_MEAL_MANAGER,
      );
      expect(await addMealStaff(db, konsumsi, outsider, MOMENT)).toEqual(
        NOT_A_RESIDENT,
      );
      expect(await addMealStaff(db, konsumsi, resident, MOMENT)).toEqual(DONE);
    });
  });

  it("are scheduled from today on, copied, and lose those days when taken off", async () => {
    await inTestDatabase(async (db) => {
      const { resident, konsumsi } = await addRecords(db);
      const on = (day: string) =>
        addMealDuty(db, konsumsi, { studentId: resident, day }, MOMENT);
      expect(await on(TODAY)).toEqual(NOT_STAFF);
      await addMealStaff(db, konsumsi, resident, MOMENT);
      expect(await on(YESTERDAY)).toEqual(PAST_DUTY);
      expect(await on(TODAY)).toEqual(DONE);
      expect(await copyMealDuties(db, konsumsi, TOMORROW, MOMENT)).toEqual(
        DONE,
      );
      const panel = await readMealOfficerPanel(db, TOMORROW);
      expect(panel.duty.map((officer) => officer.id)).toEqual([resident]);

      await removeMealStaff(db, konsumsi, resident, MOMENT);
      expect(await readMealDutyStudents(db, TODAY)).toEqual([]);
      expect(await readMealDutyStudents(db, TOMORROW)).toEqual([]);
    });
  });
});
