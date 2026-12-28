// Sample Tahun akademik of this file: 7641 to 7641.
// Sample NIMs of this file: 9990640000 to 9990640099.
import { describe, expect, it, vi } from "vitest";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormFloorAttendanceSwitches,
  dormFloorCommanderChoices,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { changeFloorSwitch } from "./change-floor-switch";
import { readStoredCount } from "./count-store";
import { NOT_FLOOR_COMMANDER } from "./floor-attendance-messages";
import { readFloorPanels } from "./floor-attendance-panel";
import { NOT_SWITCHER, PAST_OPENING } from "./floor-switch-messages";
import { readFloorSwitches } from "./floor-switches";
import { readFloorReport } from "./read-floor-report";
import { readOwnAttendance } from "./resident-attendance";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor, type TestActor } from "./test-records";

// The switch matters only while floor attendance is paused for students.
vi.mock("@/auth/roles", async (original) => ({
  ...(await original<typeof import("@/auth/roles")>()),
  ACTIONS_PAUSED: true,
}));

const inTestDatabase = withTestDatabase();

/* Angkatan 7641 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7641 = {
  startYear: 7641,
  term: "odd",
  startsOn: "7641-08-01",
  endsOn: "7642-01-31",
} as const;
const DAY = "7641-10-12";
const NEXT_DAY = "7641-10-13";
const YESTERDAY = "7641-10-11";
// 12:10 on campus on 12 October 7641: the Apel runs.
const MOMENT = new Date("7641-10-12T05:10:00Z");
const FLOOR_3 = { dorm: "dana_rakca", floor: 3 } as const;
const FLOOR_4 = { dorm: "dana_rakca", floor: 4 } as const;

interface Records {
  manager: TestActor;
  /** The resident of 334, the commander room of floor 3. */
  commander: TestActor;
  /** A resident of floor 3. */
  resident: TestActor;
  /** A resident of floor 4. */
  upstairs: TestActor;
  activityId: string;
}

async function addRecords(db: Database): Promise<Records> {
  await db.insert(academicPeriods).values(ODD_7641);
  const program = await addTestProgram(db, "Prodi Uji Saklar Lantai");
  async function student(nim: string, room: string, roles: RoleId[]) {
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: "male",
      cohortYear: 7641,
    });
    const roomId = await addTestRoom(db, {
      dorm: "dana_rakca",
      floor: Number(room.charAt(0)),
      number: room,
    });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return addTestActor(db, `Akun Uji ${nim}`, roles, studentId);
  }
  const commander = await student("9990640001", "334", ["student"]);
  const resident = await student("9990640002", "301", ["student"]);
  const upstairs = await student("9990640003", "401", ["student"]);
  const manager = await addTestActor(db, "Pengelola Uji", ["dorm_manager"]);
  await db.insert(dormFloorCommanderChoices).values({
    ...FLOOR_3,
    day: DAY,
    room: "334",
    chosenBy: manager.id,
    chosenAt: new Date(),
  });
  const activityId = await addTestActivity(db, manager.id, {
    versions: [
      {
        name: "Apel siang uji saklar",
        category: "roll_call",
        pattern: "once",
        startsOn: DAY,
        endsOn: DAY,
        startTime: "12:00",
        endTime: "12:30",
        byFloorCommanders: true,
      },
    ],
  });
  return { manager, commander, resident, upstairs, activityId };
}

function turn(db: Database, actor: TestActor, opensOn: string | null) {
  return changeFloorSwitch(db, actor, { floor: FLOOR_3, opensOn }, MOMENT);
}

function save(db: Database, records: Records, version = 0) {
  const input = {
    activityId: records.activityId,
    day: DAY,
    floor: FLOOR_3,
    version,
    presentIds: [records.resident.studentId ?? ""],
    lateIds: [],
    menstruationIds: [],
    ghuslIds: [],
    excusedIds: [],
  };
  return saveFloorAttendance(db, records.commander, input, MOMENT);
}

async function seenBy(db: Database, actor: TestActor) {
  return (await readOwnAttendance(db, actor, MOMENT)).kind;
}

async function expectClosed(db: Database, records: Records) {
  expect(await readFloorPanels(db, records.commander, MOMENT)).toEqual([]);
  expect(await save(db, records)).toEqual(NOT_FLOOR_COMMANDER);
  const report = await readFloorReport(
    db,
    { ...records.commander, name: "Akun Uji" },
    records.activityId,
    FLOOR_3,
    MOMENT,
  );
  expect(report.ok).toBe(false);
  expect(await seenBy(db, records.resident)).toBe("refused");
}

describe("a floor's presensi switch", () => {
  it("is off for a floor never changed: nothing is filled, reported or shown", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await expectClosed(db, records);
    });
  });

  it("opens filling to the commander and attendance to the floor's residents only", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await turn(db, records.manager, DAY);

      const panels = await readFloorPanels(db, records.commander, MOMENT);
      expect(panels.map((panel) => panel.floor)).toEqual([FLOOR_3]);
      expect((await save(db, records)).ok).toBe(true);
      expect(await readFloorPanels(db, records.resident, MOMENT)).toEqual([]);
      const own = await readOwnAttendance(db, records.resident, MOMENT);
      expect(own.kind === "shown" && own.attendance.mayClarify).toBe(false);
      expect(await seenBy(db, records.upstairs)).toBe("refused");
    });
  });

  it("stays closed before the date it opens from", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      await turn(db, records.manager, NEXT_DAY);

      await expectClosed(db, records);
    });
  });

  it("closes at once when turned off, keeping what was saved and every change", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await turn(db, records.manager, DAY);
      await save(db, records);

      await turn(db, records.manager, null);

      expect(await save(db, records, 1)).toEqual(NOT_FLOOR_COMMANDER);
      expect(await seenBy(db, records.resident)).toBe("refused");
      const stored = await readStoredCount(db, records.activityId, DAY);
      expect(Object.keys(stored?.marks ?? {})).not.toEqual([]);
      const log = await db.select().from(dormFloorAttendanceSwitches);
      expect(log.map((each) => each.changedBy)).toEqual([
        records.manager.id,
        records.manager.id,
      ]);
      const [newest] = await readFloorSwitches(db);
      expect(newest).toMatchObject({
        floor: 3,
        opensOn: null,
        changedBy: "Pengelola Uji",
      });
    });
  });

  it("is turned by Pengelola Asrama and BAM - Kabid Sisfo only, from today on", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const kabid = await addTestActor(db, "Kabid Uji", [
        "student",
        "bam_kabid_sisfo",
      ]);
      const kordum = await addTestActor(db, "Kordum Uji", ["bam_kordum"]);

      expect((await turn(db, kabid, DAY)).ok).toBe(true);
      expect(await turn(db, kordum, null)).toEqual(NOT_SWITCHER);
      expect(await turn(db, records.commander, null)).toEqual(NOT_SWITCHER);
      expect(await turn(db, kabid, YESTERDAY)).toEqual(PAST_OPENING);
      const other = { floor: FLOOR_4, opensOn: DAY };
      expect((await changeFloorSwitch(db, kabid, other, MOMENT)).ok).toBe(true);
      expect(await readFloorSwitches(db)).toHaveLength(2);
    });
  });
});
