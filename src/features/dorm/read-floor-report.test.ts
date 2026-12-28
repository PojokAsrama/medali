// Sample Tahun akademik of this file: 7770 to 7770.
// Sample NIMs of this file: 9990290000 to 9990290099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormLeaves, dormRoomPlaces } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import {
  FLOOR_NOT_FILLED,
  NO_REPORT,
  type Reporter,
  readFloorReport,
  readRecapReport,
} from "./read-floor-report";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const DAY = "7770-10-12";
// 12:10 on campus: the activity runs.
const MOMENT = new Date("7770-10-12T05:10:00Z");
const FLOOR = { dorm: "cipta_bakti", floor: 3 } as const;
const ACTIVITY = {
  name: "Apel siang uji",
  category: "roll_call",
  pattern: "once",
  startsOn: DAY,
  endsOn: DAY,
  startTime: "12:00",
  endTime: "12:30",
  byFloorCommanders: true,
  allowsMenstruation: true,
} as const;

async function addRecords(db: Database, category: "roll_call" | "worship") {
  await db.insert(academicPeriods).values({
    startYear: 7770,
    term: "odd",
    startsOn: "7770-08-01",
    endsOn: "7771-01-31",
  });
  const program = await addTestProgram(db, "Prodi Uji Laporan");
  const roomId = await addTestRoom(db, {
    dorm: "cipta_bakti",
    floor: 3,
    number: "312",
    capacity: 12,
  });
  async function resident(nim: string, name: string) {
    const studentId = await addTestStudent(db, program, {
      nim,
      name,
      sex: "female",
      cohortYear: 7770,
      religion: "islam",
    });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return studentId;
  }
  const haid = await resident("9990290001", "Penghuni Uji Satu");
  const sick = await resident("9990290002", "Penghuni Uji Dua");
  const manager = await addTestActor(db, "Pengelola Uji", ["dorm_manager"]);
  const activityId = await addTestActivity(db, manager.id, {
    versions: [{ ...ACTIVITY, category }],
  });
  await db.insert(dormLeaves).values({
    id: crypto.randomUUID(),
    studentId: sick,
    kind: "special",
    specialReason: "sick",
    startsAt: new Date("7770-10-12T01:00:00Z"),
    endsAt: new Date("7770-10-12T10:00:00Z"),
    purpose: "Berobat uji",
    destination: "",
    contact: "",
    status: "approved",
    sentAt: new Date("7770-10-11T01:00:00Z"),
    decidedBy: manager.id,
    decidedAt: new Date("7770-10-11T02:00:00Z"),
  });
  return { haid, sick, manager, activityId };
}

/** A reporter of one role, with an account of its own. */
async function reporterOf(
  db: Database,
  role: "bam_bphk" | "bam_kabid_sisfo" | "bam_compliance",
): Promise<Reporter> {
  const actor = await addTestActor(db, `Pelapor ${role}`, [role]);
  return { ...actor, name: `Pelapor ${role}` };
}

async function fill(
  db: Database,
  records: Awaited<ReturnType<typeof addRecords>>,
) {
  const saved = await saveFloorAttendance(
    db,
    records.manager,
    {
      activityId: records.activityId,
      day: DAY,
      floor: FLOOR,
      version: 0,
      presentIds: [],
      lateIds: [],
      menstruationIds: [records.haid],
      ghuslIds: [],
      excusedIds: [],
    },
    MOMENT,
  );
  expect(saved).toEqual({ ok: true, value: 1 });
}

describe("readFloorReport", () => {
  it("writes Haid as Izin and sick leave as Sakit, also for one who may not see Haid", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, "roll_call");
      const bphk = await reporterOf(db, "bam_bphk");
      const report = () =>
        readFloorReport(db, bphk, records.activityId, FLOOR, MOMENT);
      expect(await report()).toEqual({ ok: false, error: FLOOR_NOT_FILLED });

      await fill(db, records);
      const made = await report();

      const text = made.ok ? made.value : made.error;
      expect(text).toContain("Penghuni Uji Satu - Izin");
      expect(text).toContain("Penghuni Uji Dua - Sakit");
      expect(text).not.toContain("Haid");
    });
  });

  it("is refused to a role that fills no floor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, "roll_call");
      await fill(db, records);
      const compliance = await reporterOf(db, "bam_compliance");

      expect(
        await readFloorReport(
          db,
          compliance,
          records.activityId,
          FLOOR,
          MOMENT,
        ),
      ).toEqual({ ok: false, error: NO_REPORT });
    });
  });

  it("gives a worship activity only to one who may fill it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, "worship");
      await fill(db, records);
      const bphk = await reporterOf(db, "bam_bphk");
      const sisfo = await reporterOf(db, "bam_kabid_sisfo");
      const id = records.activityId;
      // Fills any floor, but the worship of one religion only.
      const partial: Reporter = {
        ...bphk,
        roles: ["bam_bphk", "bam_spiritual_protestant"],
      };

      expect(await readFloorReport(db, bphk, id, FLOOR, MOMENT)).toEqual({
        ok: false,
        error: NO_REPORT,
      });
      expect(await readFloorReport(db, partial, id, FLOOR, MOMENT)).toEqual({
        ok: false,
        error: NO_REPORT,
      });
      expect(await readFloorReport(db, sisfo, id, FLOOR, MOMENT)).toMatchObject(
        { ok: true },
      );
    });
  });
});

describe("readRecapReport", () => {
  it("gives Kabid Sisfo a line per floor and the asrama's total, and BPHK nothing", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, "roll_call");
      await fill(db, records);
      const sisfo = await reporterOf(db, "bam_kabid_sisfo");
      const bphk = await reporterOf(db, "bam_bphk");

      const made = await readRecapReport(db, sisfo, records.activityId, MOMENT);
      const text = made.ok ? made.value : made.error;
      expect(text).toContain("Lantai 3: Jumlah 2, Kurang 2, Hadir 0");
      expect(text).toContain("Total asrama: Jumlah 2, Kurang 2, Hadir 0");
      expect(
        await readRecapReport(db, bphk, records.activityId, MOMENT),
      ).toEqual({ ok: false, error: NO_REPORT });
    });
  });
});
