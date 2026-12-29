// Sample Tahun akademik of this file: 8812 to 8812.
// Sample NIMs of this file: 9990096100 to 9990096199.
import { describe, expect, it } from "vitest";
import {
  academicPeriods,
  dormFloorAttendanceSwitches,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { NOT_A_PARTICIPANT } from "./count-messages";
import {
  NOT_WORSHIP_FILLER,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";
import {
  addWorshipDuty,
  addWorshipStaff,
  copyWorshipDuties,
  NOT_OF_GROUP,
  NOT_OFFICER_MANAGER,
  NOT_STAFF,
  PAST_DUTY,
  readDutyStudents,
  removeWorshipStaff,
} from "./worship-officers";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 8812,
  term: "odd",
  startsOn: "8812-08-01",
  endsOn: "8813-01-31",
} as const;
const YESTERDAY = "8812-10-11";
const TODAY = "8812-10-12";
const TOMORROW = "8812-10-13";
// 12:00 on campus.
const MOMENT = new Date("8812-10-12T05:00:00Z");
const DONE = { ok: true, value: null };

type Db = Parameters<typeof addWorshipStaff>[0];

async function addRecords(db: Db) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Petugas Ibadah");
  const resident = (nim: string, religion: "islam" | "catholic") =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      cohortYear: 8812,
      religion,
    });
  return {
    ani: await resident("9990096101", "islam"),
    maria: await resident("9990096102", "catholic"),
    manager: await addTestActor(db, "Pengurus Uji", ["bam_spiritual"]),
  };
}

describe("the daily officers of Kerohanian", () => {
  it("are managed only by the group's own managers, for residents of its religion", async () => {
    await inTestDatabase(async (db) => {
      const { ani, maria, manager } = await addRecords(db);
      const catholic = { group: "catholic", studentId: maria } as const;
      expect(await addWorshipStaff(db, manager, catholic, MOMENT)).toEqual(
        NOT_OFFICER_MANAGER,
      );
      const wrong = { group: "islam", studentId: maria } as const;
      expect(await addWorshipStaff(db, manager, wrong, MOMENT)).toEqual(
        NOT_OF_GROUP,
      );
      const right = { group: "islam", studentId: ani } as const;
      expect(await addWorshipStaff(db, manager, right, MOMENT)).toEqual(DONE);
    });
  });

  it("schedules staff from today on, copies the day before, and keeps past duties when one is taken off", async () => {
    await inTestDatabase(async (db) => {
      const { ani, manager } = await addRecords(db);
      const officer = { group: "islam", studentId: ani } as const;
      const today = { ...officer, day: TODAY };
      expect(await addWorshipDuty(db, manager, today, MOMENT)).toEqual(
        NOT_STAFF,
      );
      await addWorshipStaff(db, manager, officer, MOMENT);
      const past = { ...officer, day: YESTERDAY };
      expect(await addWorshipDuty(db, manager, past, MOMENT)).toEqual(
        PAST_DUTY,
      );
      // Scheduled while that day was today.
      const yesterday = new Date("8812-10-11T05:00:00Z");
      await addWorshipDuty(db, manager, past, yesterday);
      const copy = { group: "islam", day: TODAY } as const;
      expect(await copyWorshipDuties(db, manager, copy, MOMENT)).toEqual(DONE);
      await addWorshipDuty(db, manager, { ...officer, day: TOMORROW }, MOMENT);
      expect(await readDutyStudents(db, "islam", TODAY)).toEqual([ani]);

      await removeWorshipStaff(db, manager, officer, MOMENT);
      expect(await readDutyStudents(db, "islam", YESTERDAY)).toEqual([ani]);
      expect(await readDutyStudents(db, "islam", TODAY)).toEqual([]);
      expect(await readDutyStudents(db, "islam", TOMORROW)).toEqual([]);
    });
  });
});

describe("an officer on duty", () => {
  it("fills the Muslim residents of their own floor, only on the date and while the floor is on", async () => {
    await inTestDatabase(async (db) => {
      const { ani, maria, manager } = await addRecords(db);
      const roomId = await addTestRoom(db, {
        dorm: "cipta_bakti",
        floor: 2,
        number: "261",
      });
      await db.insert(dormRoomPlaces).values([
        { studentId: ani, roomId },
        { studentId: maria, roomId },
      ]);
      const officer = await addTestActor(db, "Petugas Uji", ["student"], ani);
      const activityId = await addTestActivity(db, manager.id, {
        versions: [
          {
            name: "Subuh uji",
            category: "worship",
            pattern: "daily",
            startsOn: TODAY,
            endsOn: null,
            startTime: "04:30",
            endTime: "05:00",
            byFloorCommanders: true,
          },
        ],
      });
      const sent = {
        activityId,
        day: TODAY,
        floor: { dorm: "cipta_bakti", floor: 2 },
        version: 0,
        presentIds: [ani],
        lateIds: [],
        menstruationIds: [],
        ghuslIds: [],
        excusedIds: [],
      } as const;
      const save = (more: object = {}) =>
        saveFloorAttendance(db, officer, { ...sent, ...more } as never, MOMENT);
      const duty = { group: "islam", studentId: ani } as const;
      await addWorshipStaff(db, manager, duty, MOMENT);

      expect(await save()).toEqual(NOT_WORSHIP_FILLER);
      await addWorshipDuty(db, manager, { ...duty, day: TODAY }, MOMENT);
      // The floor is still off.
      expect(await save()).toEqual(NOT_WORSHIP_FILLER);
      await db.insert(dormFloorAttendanceSwitches).values({
        dorm: "cipta_bakti",
        floor: 2,
        opensOn: TODAY,
        changedBy: manager.id,
        changedAt: MOMENT,
      });
      expect(await save({ presentIds: [maria] })).toEqual(NOT_A_PARTICIPANT);
      // Another floor that is on is not the officer's.
      await db.insert(dormFloorAttendanceSwitches).values({
        dorm: "cipta_bakti",
        floor: 3,
        opensOn: TODAY,
        changedBy: manager.id,
        changedAt: MOMENT,
      });
      const upstairs = { floor: { dorm: "cipta_bakti", floor: 3 } };
      expect(await save(upstairs)).toEqual(NOT_WORSHIP_FILLER);
      // No duty on the next day.
      const nextDay = new Date("8812-10-13T05:00:00Z");
      expect(
        await saveFloorAttendance(
          db,
          officer,
          { ...sent, day: TOMORROW } as never,
          nextDay,
        ),
      ).toEqual(NOT_WORSHIP_FILLER);
      expect(await save()).toEqual({ ok: true, value: 1 });
      await removeWorshipStaff(db, manager, duty, MOMENT);
      expect(await save({ version: 1 })).toEqual(NOT_WORSHIP_FILLER);
    });
  });
});

describe("an officer of another group", () => {
  it("chooses Haid for their own residents, and never Mandi wajib", async () => {
    await inTestDatabase(async (db) => {
      const { maria, manager } = await addRecords(db);
      const roomId = await addTestRoom(db, {
        dorm: "cipta_bakti",
        floor: 4,
        number: "461",
      });
      await db.insert(dormRoomPlaces).values({ studentId: maria, roomId });
      await db.insert(dormFloorAttendanceSwitches).values({
        dorm: "cipta_bakti",
        floor: 4,
        opensOn: TODAY,
        changedBy: manager.id,
        changedAt: MOMENT,
      });
      const officer = await addTestActor(db, "Petugas Uji", ["student"], maria);
      const admin = await addTestActor(db, "Pengelola Uji", ["dorm_manager"]);
      const duty = { group: "catholic", studentId: maria } as const;
      await addWorshipStaff(db, admin, duty, MOMENT);
      await addWorshipDuty(db, admin, { ...duty, day: TODAY }, MOMENT);
      const activityId = await addTestActivity(db, manager.id, {
        versions: [
          {
            name: "Doa uji",
            category: "worship",
            pattern: "daily",
            startsOn: TODAY,
            endsOn: null,
            startTime: "04:30",
            endTime: "05:00",
            byFloorCommanders: true,
            allowsMenstruation: true,
            allowsGhusl: true,
          },
        ],
      });
      const save = (more: object) =>
        saveFloorAttendance(
          db,
          officer,
          {
            activityId,
            day: TODAY,
            floor: { dorm: "cipta_bakti", floor: 4 },
            version: 0,
            presentIds: [],
            lateIds: [],
            menstruationIds: [],
            ghuslIds: [],
            excusedIds: [],
            ...more,
          },
          MOMENT,
        );
      expect(await save({ ghuslIds: [maria] })).toEqual(REASON_NOT_ALLOWED);
      expect(await save({ menstruationIds: [maria] })).toEqual({
        ok: true,
        value: 1,
      });
    });
  });
});
