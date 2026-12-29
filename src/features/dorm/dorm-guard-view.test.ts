// Sample Tahun akademik of this file: 8816 to 8816.
// Sample NIMs of this file: 9990096300 to 9990096399.
import { describe, expect, it } from "vitest";
import { academicPeriods, dormRoomPlaces } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readGuardView } from "./dorm-guard-view";
import { appointGuard } from "./dorm-guards";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 8816,
  term: "odd",
  startsOn: "8816-08-01",
  endsOn: "8817-01-31",
} as const;
const TODAY = "8816-10-12";
// 12:00 on campus, and the same time a day later.
const MOMENT = new Date("8816-10-12T05:00:00Z");
const NEXT_DAY = new Date("8816-10-13T05:00:00Z");
const FLOOR = { dorm: "cipta_bakti", floor: 6 } as const;

type Db = Parameters<typeof appointGuard>[0];

async function addRecords(db: Db) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Lihat Jaga");
  const resident = (nim: string) =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      cohortYear: 8816,
      religion: "islam",
    });
  const ani = await resident("9990096301");
  const sari = await resident("9990096302");
  const roomId = await addTestRoom(db, { floor: 6, number: "663" });
  await db
    .insert(dormRoomPlaces)
    .values([ani, sari].map((studentId) => ({ studentId, roomId })));
  const manager = await addTestActor(db, "Pengurus Uji", ["dorm_manager"]);
  const activityId = await addTestActivity(db, manager.id, {
    versions: [
      {
        name: "Apel uji jaga",
        category: "roll_call",
        pattern: "daily",
        startsOn: TODAY,
        endsOn: null,
        startTime: "04:30",
        endTime: "05:00",
        byFloorCommanders: true,
        allowsMenstruation: true,
      },
    ],
  });
  const saved = await saveFloorAttendance(
    db,
    manager,
    {
      activityId,
      day: TODAY,
      floor: FLOOR,
      version: 0,
      presentIds: [ani],
      lateIds: [],
      menstruationIds: [sari],
      ghuslIds: [],
      excusedIds: [],
    },
    MOMENT,
  );
  expect(saved.ok).toBe(true);
  const guard = await addTestActor(db, "Jaga Uji", ["student"], ani);
  await appointGuard(db, manager, { day: TODAY, studentId: ani }, MOMENT);
  return { ani, sari, activityId, guard };
}

describe("the Jaga of today", () => {
  it("reads a floor with Haid as Izin, and never the reason itself", async () => {
    await inTestDatabase(async (db) => {
      const { activityId, guard } = await addRecords(db);
      const view = await readGuardView(
        db,
        guard,
        { activityId, floor: FLOOR },
        MOMENT,
      );
      const sent = JSON.stringify(view);
      expect(sent).toContain('"word":"Izin"');
      expect(sent).toContain('"word":"Hadir"');
      expect(sent).not.toMatch(/menstruation|Haid"|ghusl/);
    });
  });

  it("sees nothing the next day, and no one else sees it", async () => {
    await inTestDatabase(async (db) => {
      const { sari, activityId, guard } = await addRecords(db);
      const pick = { activityId, floor: FLOOR };
      const other = await addTestActor(db, "Lain Uji", ["student"], sari);
      expect(await readGuardView(db, other, pick, MOMENT)).toBeNull();
      expect(await readGuardView(db, guard, pick, NEXT_DAY)).toBeNull();
    });
  });
});
