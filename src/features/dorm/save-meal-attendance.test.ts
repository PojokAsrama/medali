// Sample Tahun akademik of this file: 7524 to 7524.
// Sample NIMs of this file: 9990096400 to 9990096499.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormActivityVersions,
  dormFloorCommanderChoices,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readStoredCount } from "./count-store";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import {
  NOT_FLOOR_COMMANDER,
  NOT_MEAL_FILLER,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 7524,
  term: "odd",
  startsOn: "7524-08-01",
  endsOn: "7525-01-31",
} as const;
const DAY = "7524-10-12";
// 12:10 on campus: the activity runs.
const MOMENT = new Date("7524-10-12T05:10:00Z");
const FLOOR: CommandedFloor = { dorm: "dana_rakca", floor: 3 };

const BY_FLOOR = {
  pattern: "once",
  startsOn: DAY,
  endsOn: DAY,
  startTime: "12:00",
  endTime: "12:30",
  byFloorCommanders: true,
  allowsMenstruation: true,
  allowsGhusl: true,
} as const;

async function addRecords(db: Database) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Presensi Makan");
  const roomId = await addTestRoom(db, {
    dorm: "dana_rakca",
    floor: 3,
    number: "377",
    capacity: 12,
  });
  async function resident(nim: string) {
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: "male",
      cohortYear: 7524,
    });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return studentId;
  }
  const commanderId = await resident("9990096401");
  const commander = await addTestActor(
    db,
    "Komandan Uji",
    ["student"],
    commanderId,
  );
  await db.insert(dormFloorCommanderChoices).values({
    ...FLOOR,
    day: DAY,
    room: "377",
    chosenBy: commander.id,
    chosenAt: new Date(),
  });
  return {
    commander,
    eater: await resident("9990096402"),
    konsumsi: await addTestActor(db, "Konsumsi Uji", ["bam_catering"]),
    manager: await addTestActor(db, "Pengelola Uji", ["dorm_manager"]),
    kordum: await addTestActor(db, "Kordum Uji", ["bam_kordum"]),
    mealId: await addTestActivity(db, commander.id, {
      versions: [{ ...BY_FLOOR, name: "Makan siang uji", category: "meal" }],
    }),
  };
}

function floorOf(
  activityId: string,
  more: Partial<FloorAttendanceInput> = {},
): FloorAttendanceInput {
  return {
    activityId,
    day: DAY,
    floor: FLOOR,
    version: 0,
    presentIds: [],
    lateIds: [],
    menstruationIds: [],
    ghuslIds: [],
    excusedIds: [],
    ...more,
  };
}

describe("a meal filled by floor", () => {
  it("is refused to the floor's commander and to BAM - Kordum", async () => {
    await inTestDatabase(async (db) => {
      const { commander, kordum, mealId } = await addRecords(db);
      const sent = floorOf(mealId);
      expect(await saveFloorAttendance(db, commander, sent, MOMENT)).toEqual(
        NOT_MEAL_FILLER,
      );
      expect(await saveFloorAttendance(db, kordum, sent, MOMENT)).toEqual(
        NOT_MEAL_FILLER,
      );
      expect(await readStoredCount(db, mealId, DAY)).toBeNull();
    });
  });

  it("is filled by BAM - Konsumsi and Pengelola Asrama, without Haid or Mandi wajib", async () => {
    await inTestDatabase(async (db) => {
      const { konsumsi, manager, eater, mealId } = await addRecords(db);
      for (const reason of ["menstruationIds", "ghuslIds"] as const) {
        const sent = floorOf(mealId, { [reason]: [eater] });
        expect(await saveFloorAttendance(db, konsumsi, sent, MOMENT)).toEqual(
          REASON_NOT_ALLOWED,
        );
      }
      const first = floorOf(mealId, { presentIds: [eater] });
      expect(await saveFloorAttendance(db, konsumsi, first, MOMENT)).toEqual({
        ok: true,
        value: 1,
      });
      const again = floorOf(mealId, { lateIds: [eater], version: 1 });
      expect(await saveFloorAttendance(db, manager, again, MOMENT)).toEqual({
        ok: true,
        value: 2,
      });
    });
  });

  it("does not open any other activity to BAM - Konsumsi", async () => {
    await inTestDatabase(async (db) => {
      const { commander, konsumsi } = await addRecords(db);
      const rollCallId = await addTestActivity(db, commander.id, {
        versions: [{ ...BY_FLOOR, name: "Apel uji", category: "roll_call" }],
      });
      expect(
        await saveFloorAttendance(db, konsumsi, floorOf(rollCallId), MOMENT),
      ).toEqual(NOT_FLOOR_COMMANDER);
    });
  });

  it("keeps what was saved before its Kategori became Makan", async () => {
    await inTestDatabase(async (db) => {
      const { commander, konsumsi, eater } = await addRecords(db);
      const activityId = await addTestActivity(db, commander.id, {
        versions: [{ ...BY_FLOOR, name: "Santap uji", category: "other" }],
      });
      const sent = floorOf(activityId, { presentIds: [eater] });
      expect(await saveFloorAttendance(db, commander, sent, MOMENT)).toEqual({
        ok: true,
        value: 1,
      });
      const before = await readStoredCount(db, activityId, DAY);
      await db.update(dormActivityVersions).set({ category: "meal" });

      expect(await readStoredCount(db, activityId, DAY)).toEqual(before);
      const next = floorOf(activityId, { presentIds: [eater], version: 1 });
      expect(await saveFloorAttendance(db, commander, next, MOMENT)).toEqual(
        NOT_MEAL_FILLER,
      );
      expect(await saveFloorAttendance(db, konsumsi, next, MOMENT)).toEqual({
        ok: true,
        value: 2,
      });
    });
  });
});
