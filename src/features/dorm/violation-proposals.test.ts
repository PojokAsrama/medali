// Sample Tahun akademik of this file: 7830 to 7830.
// Sample NIMs of this file: 9990091600 to 9990091699.
import { and, eq, inArray, not } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "@/db/connect";
import {
  dormActivities,
  dormActivityDaysOff,
  dormActivityVersions,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormLeaves,
  dormViolations,
  dormViolationTypes,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestRoom, placeTestResident } from "@/dorms/test-records";
import { NOT_COUNTED_YET } from "./count-view";
import { eraseActivity } from "./erase-activity";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestCount } from "./test-clarifications";
import {
  ABSENT,
  addProposalSetting,
  addTestLeaveOver,
  at,
  LATE,
  type ProposalSetting,
  switchTypeOff,
} from "./test-proposals";
import { addTestActor, EVERYONE } from "./test-records";
import { addTestViolation } from "./test-violations";
import { readViolationProposals } from "./violation-proposals";

const inTestDatabase = withTestDatabase();

const DAY = "7830-10-12";
// An hour after the Apel started, at 18:00.
const NOW = at(DAY, "19:00");

function setUp(db: Database): Promise<ProposalSetting> {
  return addProposalSetting(db, 7830, "Prodi Uji Usulan", [
    "9990091601",
    "9990091602",
    "9990091603",
    "9990091604",
    "9990091605",
  ]);
}

/** The residents proposed at a moment, with their mark, by name. */
async function proposed(db: Database, now = NOW) {
  const { rows, matching } = await readViolationProposals(db, EVERYONE, now, 1);
  expect(matching).toBe(rows.length);
  return rows.map((row) => [row.studentId, row.mark]);
}

async function changeVersion(
  db: Database,
  setting: ProposalSetting,
  values: Partial<typeof dormActivityVersions.$inferInsert>,
): Promise<void> {
  await db
    .update(dormActivityVersions)
    .set(values)
    .where(eq(dormActivityVersions.activityId, setting.activityId));
}

describe("readViolationProposals", () => {
  it("proposes the residents marked Telat and Tidak hadir, each with the type of the activity and its points, and nobody Hadir, with Mandi wajib or living in no dorm", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);

      const { rows, matching, page } = await readViolationProposals(
        db,
        EVERYONE,
        NOW,
        1,
      );

      const ofActivity = {
        countId: setting.countId,
        dorm: "cipta_bakti",
        day: DAY,
        activityName: "Apel lantai uji",
      };
      expect({ matching, page }).toEqual({ matching: 2, page: 1 });
      expect(rows).toEqual([
        {
          ...ofActivity,
          studentId: setting.ani,
          name: "Ani Uji Pelanggaran",
          nim: "9990091601",
          mark: "late",
          typeId: setting.lateTypeId,
          typeName: "Terlambat Prodi Uji Usulan",
          points: 1,
        },
        {
          ...ofActivity,
          studentId: setting.bea,
          name: "Bea Uji Pelanggaran",
          nim: "9990091602",
          mark: "absent",
          typeId: setting.absentTypeId,
          typeName: "Tidak hadir Prodi Uji Usulan",
          points: 5,
        },
      ]);
    });
  });

  it("proposes nobody 59 minutes after the start, and from 60 minutes on", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      expect(await proposed(db, at(DAY, "18:59"))).toEqual([]);
      expect(await proposed(db, at(DAY, "19:00"))).toHaveLength(2);
    });
  });

  it("waits from the other hours of that day of the week", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const weekday = new Date(`${DAY}T00:00:00Z`).getUTCDay();
      const otherHours = [
        { weekdays: [weekday], startTime: "20:00", endTime: "20:30" },
      ];
      await changeVersion(db, setting, { otherHours });

      expect(await proposed(db, at(DAY, "20:59"))).toEqual([]);
      expect(await proposed(db, at(DAY, "21:00"))).toHaveLength(2);
    });
  });

  it("still proposes after midnight for an activity that starts after 23:00", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await changeVersion(db, setting, {
        startTime: "23:30",
        endTime: "23:50",
      });
      const next = daysAfter(DAY, 1);

      expect(await proposed(db, at(next, "00:29"))).toEqual([]);
      expect(await proposed(db, at(next, "00:30"))).toHaveLength(2);
    });
  });

  it("offers a proposal up to 7 days after its activity, and no longer", async () => {
    await inTestDatabase(async (db) => {
      await setUp(db);

      const last = at(daysAfter(DAY, 7), "23:59");
      const after = at(daysAfter(DAY, 8), "00:00");
      expect(await proposed(db, last)).toHaveLength(2);
      expect(await proposed(db, after)).toEqual([]);
    });
  });

  it("proposes nobody whose approved leave covers the activity", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await addTestLeaveOver(db, setting, setting.bea);

      expect(await proposed(db)).toEqual([[setting.ani, "late"]]);
    });
  });

  it("still proposes one back late from a leave that ended before the activity", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await db.insert(dormLeaves).values({
        id: crypto.randomUUID(),
        studentId: setting.bea,
        kind: "outing",
        startsAt: at(setting.day, "00:00"),
        endsAt: at(setting.day, "00:30"),
        returnedAt: at(setting.day, "23:30"),
        purpose: "Membeli buku kuliah",
        destination: "Bintaro",
        contact: "",
        status: "completed",
        sentAt: at(setting.day, "00:00"),
        decidedBy: setting.fillerId,
        decidedAt: at(setting.day, "00:00"),
      });

      expect(await proposed(db)).toContainEqual([setting.bea, "absent"]);
    });
  });

  it("reads only the students the account may see", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const visible = and(EVERYONE, eq(students.id, setting.bea)) ?? EVERYONE;

      const { rows } = await readViolationProposals(db, visible, NOW, 1);

      expect(rows.map((row) => row.studentId)).toEqual([setting.bea]);
    });
  });

  it("gives none for a draft, nor for an activity BAM counts", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await db
        .update(dormAttendanceCounts)
        .set({ announcedAt: null, announcedBy: null })
        .where(eq(dormAttendanceCounts.id, setting.countId));
      expect(await proposed(db)).toEqual([]);

      await db
        .update(dormAttendanceCounts)
        .set({ announcedAt: NOW, announcedBy: setting.fillerId })
        .where(eq(dormAttendanceCounts.id, setting.countId));
      expect(await proposed(db)).toHaveLength(2);

      await changeVersion(db, setting, { byFloorCommanders: false });
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("gives none for an activity marked as not held that day, or removed from that day on, and some for one removed later", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const { activityId, fillerId } = setting;
      const removeFrom = (day: string) =>
        db
          .update(dormActivities)
          .set({ removedFrom: day, deletedAt: NOW, deletedBy: fillerId })
          .where(eq(dormActivities.id, activityId));

      await removeFrom(daysAfter(DAY, 1));
      expect(await proposed(db)).toHaveLength(2);
      await removeFrom(DAY);
      expect(await proposed(db)).toEqual([]);

      await removeFrom(daysAfter(DAY, 1));
      await db.insert(dormActivityDaysOff).values({ activityId, day: DAY });
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("gives none for a mark whose type is Tidak ada or switched off, and the others stay", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await changeVersion(db, setting, { lateTypeId: null });
      expect(await proposed(db)).toEqual([[setting.bea, "absent"]]);

      await changeVersion(db, setting, { lateTypeId: setting.lateTypeId });
      await switchTypeOff(db, setting.absentTypeId);
      expect(await proposed(db)).toEqual([[setting.ani, "late"]]);

      await switchTypeOff(db, setting.lateTypeId);
      expect(await proposed(db)).toEqual([]);
    });
  });

  it("shows the points its type has now", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      await db
        .update(dormViolationTypes)
        .set({ points: 9 })
        .where(eq(dormViolationTypes.id, setting.lateTypeId));

      const { rows } = await readViolationProposals(db, EVERYONE, NOW, 1);

      expect(rows.map((row) => row.points)).toEqual([9, 5]);
    });
  });

  it("leaves out a mark with a violation, brings it back once that is cancelled, and not once it is removed as a wrong entry", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const by = setting.fillerId;
      const scheduled = {
        attendanceCountId: setting.countId,
        typeId: setting.lateTypeId,
        points: 1,
      };
      const cancel = {
        cancelledBy: by,
        cancelledAt: at(DAY, "20:30"),
      };
      await addTestViolation(db, setting.ani, by, DAY, {
        ...scheduled,
        ...cancel,
      });
      expect(await proposed(db)).toHaveLength(2);

      // Scheduled again after the cancel, which the database allows.
      await addTestViolation(db, setting.ani, by, DAY, scheduled);
      expect(await proposed(db)).toEqual([[setting.bea, "absent"]]);

      await addTestViolation(db, setting.bea, by, DAY, {
        ...scheduled,
        removedBy: by,
        removedAt: at(DAY, "21:30"),
        removalReason: "Salah input uji",
      });
      expect(await proposed(db, at(DAY, "22:00"))).toEqual([]);
    });
  });

  it("is not hidden by a violation recorded by hand with another type or on another day", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const { ani, fillerId, lateTypeId, absentTypeId } = setting;
      await addTestViolation(db, ani, fillerId, DAY, {
        typeId: absentTypeId,
        points: 5,
      });
      await addTestViolation(db, ani, fillerId, daysAfter(DAY, -1), {
        typeId: lateTypeId,
        points: 1,
      });

      expect(await proposed(db)).toHaveLength(2);
    });
  });

  it("is left out once the same type is recorded for the student on that day by the form or a file, and comes back once that is cancelled", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const { ani, bea, fillerId, lateTypeId } = setting;
      const id = await addTestViolation(db, ani, fillerId, DAY, {
        typeId: lateTypeId,
        points: 1,
      });

      expect(await proposed(db)).toEqual([[bea, "absent"]]);

      await db
        .update(dormViolations)
        .set({ cancelledBy: fillerId, cancelledAt: at(DAY, "20:30") })
        .where(eq(dormViolations.id, id));
      expect(await proposed(db)).toHaveLength(2);
    });
  });

  it("shows the latest day first, 20 a page", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const { ani, bea, cici } = setting;
      const marks = { [ani]: LATE, [bea]: ABSENT, [cici]: LATE };
      for (let back = 1; back <= 7; back++) {
        await addTestCount(db, {
          activityId: setting.activityId,
          day: daysAfter(DAY, -back),
          byId: setting.fillerId,
          marks,
        });
      }

      const first = await readViolationProposals(db, EVERYONE, NOW, 1);
      const last = await readViolationProposals(db, EVERYONE, NOW, 9);

      expect(first).toMatchObject({ matching: 23, page: 1 });
      expect(first.rows).toHaveLength(20);
      expect(first.rows[0]?.day).toBe(DAY);
      expect(last).toMatchObject({ matching: 23, page: 2 });
      expect(last.rows.map((row) => row.day)).toEqual([
        daysAfter(DAY, -7),
        daysAfter(DAY, -7),
        daysAfter(DAY, -7),
      ]);
    });
  });

  it("goes with the history of an activity removed with it", async () => {
    await inTestDatabase(async (db) => {
      const setting = await setUp(db);
      const sisfo = await addTestActor(db, "Kabid Sisfo Uji Usulan", [
        "bam_kabid_sisfo",
      ]);

      const erased = await eraseActivity(
        db,
        null,
        sisfo,
        setting.activityId,
        1,
      );

      expect(erased.ok).toBe(true);
      expect(await proposed(db)).toEqual([]);
    });
  });
});

describe("the proposals of a floor", () => {
  const PLACE = { dorm: "cipta_bakti", floor: 3 } as const;

  /** Ani and Bea live on floor 3, Cici on floor 4, and no floor is filled. */
  async function onFloors(db: Database): Promise<ProposalSetting> {
    const setting = await setUp(db);
    const { ani, bea, cici, outsider, countId } = setting;
    const third = await addTestRoom(db, { number: "366", floor: 3 });
    const fourth = await addTestRoom(db, { number: "466", floor: 4 });
    await placeTestResident(db, third, ani);
    await placeTestResident(db, third, bea);
    await placeTestResident(db, fourth, cici);
    await db
      .delete(dormAttendanceMarks)
      .where(
        and(
          eq(dormAttendanceMarks.countId, countId),
          not(inArray(dormAttendanceMarks.studentId, [outsider])),
        ),
      );
    return setting;
  }

  function save(
    db: Database,
    setting: ProposalSetting,
    version: number,
    chosen: Partial<FloorAttendanceInput>,
  ) {
    const filler = {
      id: setting.fillerId,
      roles: ["dorm_manager" as const],
      studentId: null,
    };
    const input: FloorAttendanceInput = {
      activityId: setting.activityId,
      day: DAY,
      floor: PLACE,
      version,
      presentIds: [],
      lateIds: [],
      menstruationIds: [],
      ghuslIds: [],
      excusedIds: [],
      ...chosen,
    };
    return saveFloorAttendance(db, filler, input, at(DAY, "18:10"));
  }

  it("are only those of the floor filled, and follow a later change of it", async () => {
    await inTestDatabase(async (db) => {
      const setting = await onFloors(db);
      const { ani, bea } = setting;
      expect(await proposed(db)).toEqual([]);

      const first = await save(db, setting, NOT_COUNTED_YET, {
        lateIds: [ani],
      });
      expect(first).toEqual({ ok: true, value: 1 });
      // Cici of floor 4, which nobody filled, is not among them.
      expect(await proposed(db)).toEqual([
        [ani, "late"],
        [bea, "absent"],
      ]);

      const second = await save(db, setting, 1, { presentIds: [ani, bea] });
      expect(second).toEqual({ ok: true, value: 2 });
      expect(await proposed(db)).toEqual([]);
    });
  });
});
