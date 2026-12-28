// Sample Tahun akademik of this file: 8812 to 8812.
// Sample NIMs of this file: 9990096100 to 9990096199.
import { describe, expect, it } from "vitest";
import { academicPeriods } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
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
