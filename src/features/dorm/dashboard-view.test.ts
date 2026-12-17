// Sample Tahun akademik of this file: 3800 to 3800.
// Sample NIMs of this file: 9938000000 to 9938000099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, dormLeaves, students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { DORM_IDS } from "@/dorms/dorms";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { loadDashboard } from "./dashboard-view";
import { readDayAttendance } from "./day-attendance";
import { addTestActivity } from "./test-activities";
import { addTestClarification, addTestCount } from "./test-clarifications";
import { addTestActor, EVERYONE } from "./test-records";

const inTestDatabase = withTestDatabase();

/* Angkatan 3800 is in semester 1 in this period, so it lives in the dorm. */
const ODD_3800 = {
  startYear: 3800,
  term: "odd",
  startsOn: "3800-08-01",
  endsOn: "3801-01-31",
} as const;
const TODAY = "3800-10-14";
const YESTERDAY = "3800-10-13";
// 10:00 on campus on 14 October 3800.
const MOMENT = new Date("3800-10-14T03:00:00Z");

async function addRecords(db: Database) {
  await db.insert(academicPeriods).values(ODD_3800);
  const own = await addTestProgram(db, "Prodi Uji Dashboard Asrama");
  const other = await addTestProgram(db, "Prodi Uji Dashboard Lain");
  const student = (
    program: number,
    nim: string,
    sex: "female" | "male" = "female",
  ) =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji Dashboard ${nim.slice(-2)}`,
      cohortYear: 3800,
      sex,
    });
  const ani = await student(own, "9938000001");
  const budi = await student(own, "9938000002", "male");
  const cici = await student(other, "9938000003");
  const dedi = await student(other, "9938000004", "male");
  const counter = await addTestActor(db, "BAM Uji Dashboard", ["bam_bphk"]);
  const activityId = await addTestActivity(db, counter.id, {
    versions: [{ startsOn: "3800-08-01" }],
  });
  return { own, ani, budi, cici, dedi, counter, activityId };
}

type Records = Awaited<ReturnType<typeof addRecords>>;

function leaveOf(
  records: Records,
  studentId: string,
  more: Partial<typeof dormLeaves.$inferInsert>,
) {
  return {
    id: crypto.randomUUID(),
    studentId,
    kind: "outing" as const,
    startsAt: new Date(`${TODAY}T08:00:00+07:00`),
    endsAt: new Date(`${TODAY}T16:00:00+07:00`),
    purpose: "Membeli buku kuliah",
    destination: "Bintaro",
    contact: "",
    status: "approved" as const,
    sentAt: MOMENT,
    decidedBy: records.counter.id,
    decidedAt: MOMENT,
    ...more,
  };
}

/** Yesterday's count: Ani and Dedi absent, Budi and Cici present. */
function addYesterdaysCount(db: Database, records: Records) {
  return addTestCount(db, {
    activityId: records.activityId,
    day: YESTERDAY,
    byId: records.counter.id,
    marks: {
      [records.ani]: { isAbsent: true, note: "" },
      [records.budi]: { isAbsent: false, note: "" },
      [records.cici]: { isAbsent: false, note: "" },
      [records.dedi]: { isAbsent: true, note: "" },
    },
  });
}

/** An account that sees every student, and the names of those out. */
const EVERY_ROW = { visible: EVERYONE, namesVisible: EVERYONE };

const OWN_PROGRAM = (records: Records) =>
  eq(students.studyProgramId, records.own);

describe("loadDashboard", () => {
  it("counts the residents of each dorm today", async () => {
    await inTestDatabase(async (db) => {
      await addRecords(db);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.residents).toMatchObject({ cipta_bakti: 2, dana_rakca: 2 });
    });
  });

  it("counts those out now, those of them late, and the requests that wait, of the residents, as Perizinan asrama counts them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db.insert(dormLeaves).values([
        leaveOf(records, records.ani, {}),
        leaveOf(records, records.budi, {
          startsAt: new Date(`${TODAY}T05:00:00+07:00`),
          endsAt: new Date(`${TODAY}T09:00:00+07:00`),
        }),
        leaveOf(records, records.cici, {
          status: "submitted",
          decidedBy: null,
          decidedAt: null,
        }),
        leaveOf(records, records.dedi, {
          kind: "skip_activities",
          destination: "",
        }),
      ]);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.leave).toEqual({ out: 2, outLate: 1, waiting: 1 });
    });
  });

  it("counts Kehadiran 7 hari terakhir over the announced activities that are over, with leave and accepted clarifications applied as Kegiatan asrama does", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const countId = await addYesterdaysCount(db, records);
      await db.insert(dormLeaves).values(
        leaveOf(records, records.ani, {
          startsAt: new Date(`${YESTERDAY}T05:00:00+07:00`),
          endsAt: new Date(`${YESTERDAY}T07:00:00+07:00`),
          status: "completed",
          returnedAt: new Date(`${YESTERDAY}T07:00:00+07:00`),
        }),
      );
      await addTestClarification(db, records.counter.id, {
        countId,
        studentId: records.dedi,
        status: "accepted",
      });

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);
      const shown = await readDayAttendance(db, YESTERDAY, EVERYONE);

      expect(view.overall).toEqual({
        attendance: { present: 3, absent: 0, leave: 1 },
        activities: 1,
        announced: 1,
      });
      expect(shown[records.activityId]).toMatchObject({
        present: 3,
        absent: 0,
      });
      expect(view.byDorm).toMatchObject({
        cipta_bakti: { present: 1, absent: 0, leave: 1 },
        dana_rakca: { present: 2, absent: 0, leave: 0 },
      });
      expect(view.byOrganiser.coach).toEqual(view.overall);
    });
  });

  it("leaves out today's activity until it is over, and a draft", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const evening = await addTestActivity(db, records.counter.id, {
        versions: [
          { startsOn: "3800-08-01", startTime: "21:00", endTime: "21:30" },
        ],
      });
      const marks = { [records.ani]: { isAbsent: true, note: "" } };
      await addTestCount(db, {
        activityId: evening,
        day: TODAY,
        byId: records.counter.id,
        marks,
      });
      await addTestCount(db, {
        activityId: records.activityId,
        day: YESTERDAY,
        byId: records.counter.id,
        marks,
        isAnnounced: false,
      });

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.overall.activities).toBe(0);
    });
  });

  it("is right again the next time it is read, after an absence is announced and leave approved", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const before = await loadDashboard(db, EVERY_ROW, MOMENT);
      await addYesterdaysCount(db, records);
      await db.insert(dormLeaves).values(leaveOf(records, records.ani, {}));

      const after = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(before.overall.activities).toBe(0);
      expect(before.leave.out).toBe(0);
      expect(after.overall).toEqual({
        attendance: { present: 2, absent: 2, leave: 0 },
        activities: 1,
        announced: 1,
      });
      expect(after.leave.out).toBe(1);
    });
  });

  it("lists today's and the 7 dates before's activities, the latest first, with the numbers of the announced counts", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addYesterdaysCount(db, records);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      const { lines, matching, page } = view.activities;
      expect({ matching, page }).toEqual({ matching: 8, page: 1 });
      expect(lines.map((line) => line.day)).toEqual([
        TODAY,
        YESTERDAY,
        "3800-10-12",
        "3800-10-11",
        "3800-10-10",
        "3800-10-09",
        "3800-10-08",
        "3800-10-07",
      ]);
      expect(lines[0]).toMatchObject({ participants: 4, attendance: null });
      expect(lines[1]).toMatchObject({
        participants: 4,
        attendance: { present: 2, absent: 2, leave: 0 },
      });
    });
  });

  it("shows 25 lines a page, and the last page for a page past it", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      for (const startTime of ["06:30", "07:30", "08:30"]) {
        await addTestActivity(db, records.counter.id, {
          versions: [{ startsOn: "3800-08-01", startTime, endTime: "09:00" }],
        });
      }

      const second = await loadDashboard(db, EVERY_ROW, MOMENT, 2);
      const past = await loadDashboard(db, EVERY_ROW, MOMENT, 9);

      expect(second.activities.matching).toBe(32);
      expect(second.activities.lines).toHaveLength(7);
      expect(past.activities.page).toBe(2);
    });
  });

  it("counts the requests of each kind that start this month, in every status", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db.insert(dormLeaves).values([
        leaveOf(records, records.ani, {}),
        leaveOf(records, records.budi, {
          status: "rejected",
          decisionNote: "Tidak sesuai ketentuan",
          startsAt: new Date("3800-10-01T00:00:00+07:00"),
          endsAt: new Date("3800-10-01T09:00:00+07:00"),
        }),
        leaveOf(records, records.cici, {
          kind: "special",
          specialReason: "family",
          startsAt: new Date("3800-10-31T20:00:00+07:00"),
          endsAt: new Date("3800-11-02T09:00:00+07:00"),
        }),
        leaveOf(records, records.dedi, {
          startsAt: new Date("3800-09-30T20:00:00+07:00"),
          endsAt: new Date("3800-09-30T23:00:00+07:00"),
          status: "completed",
          returnedAt: new Date("3800-09-30T22:00:00+07:00"),
        }),
      ]);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.monthLeave).toEqual({
        outing: 2,
        skip_activities: 0,
        special: 1,
      });
    });
  });

  it("lists those out of the dorm, the soonest return first, with their leave, Tujuan, room and lateness", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db.insert(dormLeaves).values([
        leaveOf(records, records.ani, {}),
        leaveOf(records, records.budi, {
          kind: "special",
          specialReason: "sick",
          destination: "",
          startsAt: new Date(`${YESTERDAY}T08:00:00+07:00`),
          endsAt: new Date(`${TODAY}T09:00:00+07:00`),
        }),
      ]);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.out).toEqual({
        hasMore: false,
        total: 2,
        residents: [
          expect.objectContaining({
            name: "Penghuni Uji Dashboard 02",
            kind: "special",
            destination: "",
            room: "Asrama Dana Rakca, belum diplot",
            isLate: true,
          }),
          expect.objectContaining({
            name: "Penghuni Uji Dashboard 01",
            kind: "outing",
            destination: "Bintaro",
            room: "Asrama Cipta Bakti, belum diplot",
            isLate: false,
          }),
        ],
      });
    });
  });

  it("shows at most 20 of those out, and says there are more", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const program = await addTestProgram(db, "Prodi Uji Dashboard Banyak");
      const leaves = [];
      for (let place = 10; place < 31; place++) {
        const studentId = await addTestStudent(db, program, {
          nim: `99380000${place}`,
          name: `Penghuni Uji Dashboard ${place}`,
          cohortYear: 3800,
        });
        leaves.push(leaveOf(records, studentId, {}));
      }
      await db.insert(dormLeaves).values(leaves);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT);

      expect(view.leave.out).toBe(21);
      expect(view.out?.residents).toHaveLength(20);
      expect(view.out?.hasMore).toBe(true);
      expect(view.out?.total).toBe(21);
    });
  });

  it("reads no names, Tujuan or rooms for an account without the right to them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db.insert(dormLeaves).values(leaveOf(records, records.ani, {}));

      const view = await loadDashboard(
        db,
        { visible: EVERYONE, namesVisible: null },
        MOMENT,
      );

      expect(view.leave.out).toBe(1);
      expect(view.out).toBeNull();
    });
  });

  it("counts and names only the students of their own program for Ketua Program Studi", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addYesterdaysCount(db, records);
      await db.insert(dormLeaves).values([
        leaveOf(records, records.ani, {}),
        leaveOf(records, records.cici, {}),
        leaveOf(records, records.dedi, {
          status: "submitted",
          decidedBy: null,
          decidedAt: null,
        }),
      ]);
      const own = OWN_PROGRAM(records);

      const view = await loadDashboard(
        db,
        { visible: own, namesVisible: own },
        MOMENT,
      );

      expect(view.residents).toMatchObject({ cipta_bakti: 1, dana_rakca: 1 });
      expect(view.leave).toEqual({ out: 1, outLate: 0, waiting: 0 });
      expect(view.overall.attendance).toEqual({
        present: 1,
        absent: 1,
        leave: 0,
      });
      expect(view.byDorm).toMatchObject({
        cipta_bakti: { present: 0, absent: 1, leave: 0 },
        dana_rakca: { present: 1, absent: 0, leave: 0 },
      });
      const [today, yesterday] = view.activities.lines;
      expect(today?.participants).toBe(2);
      expect(yesterday?.participants).toBe(2);
      expect(view.monthLeave).toEqual({
        outing: 1,
        skip_activities: 0,
        special: 0,
      });
      expect(view.out?.residents.map((each) => each.name)).toEqual([
        "Penghuni Uji Dashboard 01",
      ]);
    });
  });

  it("counts every resident out but tells how many it names, for Ketua Program Studi with a role that sees everyone", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await db
        .insert(dormLeaves)
        .values([
          leaveOf(records, records.ani, {}),
          leaveOf(records, records.cici, {}),
        ]);

      const view = await loadDashboard(
        db,
        { visible: EVERYONE, namesVisible: OWN_PROGRAM(records) },
        MOMENT,
      );

      expect(view.leave.out).toBe(2);
      expect(view.out?.residents).toHaveLength(1);
      expect(view.out?.total).toBe(1);
    });
  });

  it("counts no activity for Ketua Program Studi when none of their students has a mark in the announced ones", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addTestCount(db, {
        activityId: records.activityId,
        day: YESTERDAY,
        byId: records.counter.id,
        marks: { [records.cici]: { isAbsent: false, note: "" } },
      });
      const own = OWN_PROGRAM(records);

      const view = await loadDashboard(
        db,
        { visible: own, namesVisible: own },
        MOMENT,
      );

      expect(view.overall).toMatchObject({ activities: 0, announced: 1 });
    });
  });
});

/**
 * Eko, an Internasional woman of angkatan 3799, so outside the dorm
 * angkatan: she lives in Asrama Wismantara Putri.
 */
function addWismantaraResident(db: Database, records: Records) {
  return addTestStudent(db, records.own, {
    nim: "9938000005",
    name: "Penghuni Uji Dashboard 05",
    cohortYear: 3799,
    stage: 2,
    isInternational: true,
  });
}

describe("loadDashboard for the chosen dorms", () => {
  it("counts the residents, those out and late, the requests that wait, Kehadiran and Perizinan bulan ini only of the chosen dorms, and lists only their residents out", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addYesterdaysCount(db, records);
      await db.insert(dormLeaves).values([
        leaveOf(records, records.ani, {}),
        leaveOf(records, records.budi, {
          startsAt: new Date(`${TODAY}T05:00:00+07:00`),
          endsAt: new Date(`${TODAY}T09:00:00+07:00`),
        }),
        leaveOf(records, records.cici, {
          status: "submitted",
          decidedBy: null,
          decidedAt: null,
        }),
        leaveOf(records, records.dedi, {
          status: "submitted",
          decidedBy: null,
          decidedAt: null,
        }),
      ]);

      const view = await loadDashboard(db, EVERY_ROW, MOMENT, 1, [
        "dana_rakca",
      ]);

      expect(view.residents).toEqual({
        wismantara_putra: 0,
        wismantara_putri: 0,
        dana_rakca: 2,
        cipta_bakti: 0,
      });
      expect(view.leave).toEqual({ out: 1, outLate: 1, waiting: 1 });
      expect(view.monthLeave).toEqual({
        outing: 2,
        skip_activities: 0,
        special: 0,
      });
      expect(view.out?.total).toBe(1);
      expect(view.out?.residents.map((resident) => resident.name)).toEqual([
        "Penghuni Uji Dashboard 02",
      ]);
      expect(view.overall).toEqual({
        attendance: { present: 1, absent: 1, leave: 0 },
        activities: 1,
        announced: 1,
      });
      expect(view.byDorm).toMatchObject({
        dana_rakca: { present: 1, absent: 1, leave: 0 },
        cipta_bakti: { present: 0, absent: 0, leave: 0 },
      });
      expect(view.activities.lines[1]).toMatchObject({ participants: 2 });
    });
  });

  it("counts a resident of Wismantara under every dorm, and not under Dana Rakca and Cipta Bakti", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addWismantaraResident(db, records);

      const every = await loadDashboard(db, EVERY_ROW, MOMENT, 1, DORM_IDS);
      const two = await loadDashboard(db, EVERY_ROW, MOMENT, 1, [
        "dana_rakca",
        "cipta_bakti",
      ]);

      expect(every.residents).toMatchObject({
        wismantara_putri: 1,
        dana_rakca: 2,
        cipta_bakti: 2,
      });
      expect(two.residents).toMatchObject({
        wismantara_putri: 0,
        dana_rakca: 2,
        cipta_bakti: 2,
      });
    });
  });

  it("lists only the activities for the residents of the chosen dorms", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addWismantaraResident(db, records);
      await addTestActivity(db, records.counter.id, {
        versions: [{ startsOn: "3800-08-01", audience: "wismantara_putri" }],
      });

      const every = await loadDashboard(db, EVERY_ROW, MOMENT, 1, DORM_IDS);
      const two = await loadDashboard(db, EVERY_ROW, MOMENT, 1, [
        "dana_rakca",
        "cipta_bakti",
      ]);

      expect(every.activities.matching).toBe(16);
      expect(two.activities.matching).toBe(8);
    });
  });

  it("tells an activity filled by the floor commanders as one for Dana Rakca and Cipta Bakti, whatever its Peserta", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addWismantaraResident(db, records);
      for (const audience of ["all", "wismantara_putra"] as const) {
        await addTestActivity(db, records.counter.id, {
          versions: [
            { startsOn: "3800-08-01", audience, byFloorCommanders: true },
          ],
        });
      }

      const wismantara = await loadDashboard(db, EVERY_ROW, MOMENT, 1, [
        "wismantara_putra",
        "wismantara_putri",
      ]);
      const danaRakca = await loadDashboard(db, EVERY_ROW, MOMENT, 1, [
        "dana_rakca",
      ]);

      expect(wismantara.activities.matching).toBe(8);
      expect(danaRakca.activities.matching).toBe(24);
    });
  });

  it("counts and names only the residents of their own program in the chosen dorms for Ketua Program Studi", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await addWismantaraResident(db, records);
      await db
        .insert(dormLeaves)
        .values([
          leaveOf(records, records.ani, {}),
          leaveOf(records, records.cici, {}),
        ]);
      const own = OWN_PROGRAM(records);

      const view = await loadDashboard(
        db,
        { visible: own, namesVisible: own },
        MOMENT,
        1,
        ["dana_rakca", "cipta_bakti"],
      );

      expect(view.residents).toEqual({
        wismantara_putra: 0,
        wismantara_putri: 0,
        dana_rakca: 1,
        cipta_bakti: 1,
      });
      expect(view.leave.out).toBe(1);
      expect(view.out?.residents.map((resident) => resident.name)).toEqual([
        "Penghuni Uji Dashboard 01",
      ]);
    });
  });
});
