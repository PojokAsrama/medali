// Sample Tahun akademik of this file: 7526 to 7526.
// Sample NIMs of this file: 9990096600 to 9990096699.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormFloorAttendanceSwitches,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { CommanderDorm } from "@/dorms/floor-commanders";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import { NOT_ITS_DAY, NOT_MEAL_FILLER } from "./floor-attendance-messages";
import { readMealDutyView } from "./meal-duty-view";
import { addMealDuty, addMealStaff, removeMealDuty } from "./meal-officers";
import { saveAllMealFloors, savedFloorsWords } from "./meal-save-all";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 7526,
  term: "odd",
  startsOn: "7526-08-01",
  endsOn: "7527-01-31",
} as const;
const DAY = "7526-10-12";
// 12:10 on campus: the meal runs.
const MOMENT = new Date("7526-10-12T05:10:00Z");

async function addRecords(db: Database) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Petugas Santap");
  async function resident(nim: string, dorm: CommanderDorm, floor: number) {
    const roomId = await addTestRoom(db, {
      dorm,
      floor,
      number: `${floor}${nim.slice(-2)}`,
      capacity: 12,
    });
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: dorm === "dana_rakca" ? "male" : "female",
      cohortYear: 7526,
    });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return studentId;
  }
  const officerId = await resident("9990096601", "dana_rakca", 2);
  const third = await resident("9990096602", "dana_rakca", 3);
  await resident("9990096603", "dana_rakca", 4);
  await resident("9990096604", "cipta_bakti", 3);
  const konsumsi = await addTestActor(db, "Konsumsi Uji", ["bam_catering"]);
  const officer = await addTestActor(db, "Petugas Uji", ["student"], officerId);
  const mealId = await addTestActivity(db, konsumsi.id, {
    versions: [
      {
        name: "Makan siang uji",
        category: "meal",
        pattern: "once",
        startsOn: DAY,
        endsOn: DAY,
        startTime: "12:00",
        endTime: "12:30",
        byFloorCommanders: true,
      },
    ],
  });
  const floors = [
    ["dana_rakca", 2],
    ["dana_rakca", 3],
    ["cipta_bakti", 3],
  ] as const;
  for (const [dorm, floor] of floors) {
    await db.insert(dormFloorAttendanceSwitches).values({
      dorm,
      floor,
      opensOn: DAY,
      changedBy: konsumsi.id,
      changedAt: MOMENT,
    });
  }
  return { officerId, officer, konsumsi, third, mealId };
}

function sent(
  activityId: string,
  floor: number,
  dorm: CommanderDorm = "dana_rakca",
): FloorAttendanceInput {
  return {
    activityId,
    day: DAY,
    floor: { dorm, floor },
    version: 0,
    presentIds: [],
    lateIds: [],
    menstruationIds: [],
    ghuslIds: [],
    excusedIds: [],
  };
}

async function schedule(
  db: Database,
  records: Awaited<ReturnType<typeof addRecords>>,
) {
  const { konsumsi, officerId } = records;
  await addMealStaff(db, konsumsi, officerId, MOMENT);
  const duty = { studentId: officerId, day: DAY };
  await addMealDuty(db, konsumsi, duty, MOMENT);
  return duty;
}

describe("the officer of Konsumsi on duty", () => {
  it("fills only today, on the switched-on floors of their own dorm", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { officer, konsumsi, mealId } = records;
      const save = (input: FloorAttendanceInput, moment = MOMENT) =>
        saveFloorAttendance(db, officer, input, moment);
      expect(await save(sent(mealId, 3))).toEqual(NOT_MEAL_FILLER);
      const duty = await schedule(db, records);

      expect(await save(sent(mealId, 4))).toEqual(NOT_MEAL_FILLER);
      expect(await save(sent(mealId, 3, "cipta_bakti"))).toEqual(
        NOT_MEAL_FILLER,
      );
      const tomorrow = new Date("7526-10-13T05:10:00Z");
      expect(await save(sent(mealId, 3), tomorrow)).toEqual(NOT_ITS_DAY);
      expect(await save(sent(mealId, 3))).toEqual({ ok: true, value: 1 });

      await removeMealDuty(db, konsumsi, duty, MOMENT);
      expect(await save({ ...sent(mealId, 3), version: 1 })).toEqual(
        NOT_MEAL_FILLER,
      );
    });
  });

  it("saves every floor not saved yet, never one saved by someone else", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { officer, konsumsi, third, mealId } = records;
      await schedule(db, records);
      const pick = { activityId: null, floor: null };
      const before = await readMealDutyView(db, officer, pick, MOMENT);
      expect(before?.floors).toEqual([
        { floor: { dorm: "dana_rakca", floor: 2 }, isSaved: false },
        { floor: { dorm: "dana_rakca", floor: 3 }, isSaved: false },
      ]);
      const late = { ...sent(mealId, 3), lateIds: [third] };
      await saveFloorAttendance(db, konsumsi, late, MOMENT);

      const done = await saveAllMealFloors(
        db,
        officer,
        sent(mealId, 2),
        [3, 4],
        MOMENT,
      );
      expect(done.saved).toEqual([2]);
      expect(done.refused.map((each) => each.floor)).toEqual([3, 4]);
      expect(savedFloorsWords(done).error).toContain(
        "lantai 3 (sudah disimpan orang lain)",
      );
    });
  });
});
