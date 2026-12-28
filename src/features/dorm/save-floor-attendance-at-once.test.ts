// Sample NIMs of this file: 9990030000 to 9990030099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  academicPeriods,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormFloorAttendances,
  dormRoomPlaces,
} from "@/db/schema";
import { withOwnTestDatabase } from "@/db/test-database-at-once";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { readStoredCount } from "./count-store";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import { FLOOR_CHANGED, GHUSL_USED_UP } from "./floor-attendance-messages";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

/*
 * Two saves at the same moment need two connections that both see the
 * saved floor. So these checks have a database of their own, dropped at
 * the end.
 */
const own = withOwnTestDatabase("presensilantai");

const DAY = "2026-10-12";
// 12:10 on campus on 12 October 2026.
const MOMENT = new Date("2026-10-12T05:10:00Z");

describe("two floor commanders of one room saving their floor at the same moment", () => {
  it("keeps the first: the second waits, then is told it was changed by someone else", async () => {
    const db = own.db;
    await db.insert(academicPeriods).values({
      startYear: 2026,
      term: "odd",
      startsOn: "2026-08-01",
      endsOn: "2027-01-31",
    });
    const program = await addTestProgram(db, "Prodi Uji Lantai Sekaligus");
    const roomId = await addTestRoom(db, {
      dorm: "cipta_bakti",
      floor: 3,
      number: "312",
    });
    const commander = async (nim: string) => {
      const studentId = await addTestStudent(db, program, {
        nim,
        name: `Komandan Uji ${nim}`,
        religion: "islam",
      });
      await db.insert(dormRoomPlaces).values({ studentId, roomId });
      return addTestActor(db, `Komandan Uji ${nim}`, ["student"], studentId);
    };
    const first = await commander("9990030001");
    const second = await commander("9990030002");
    const activityId = await addTestActivity(db, first.id, {
      versions: [
        {
          pattern: "once",
          startsOn: DAY,
          endsOn: DAY,
          startTime: "12:00",
          endTime: "12:30",
          byFloorCommanders: true,
        },
      ],
    });
    const floor = (presentIds: string[]): FloorAttendanceInput => ({
      activityId,
      day: DAY,
      floor: { dorm: "cipta_bakti", floor: 3 },
      version: 0,
      presentIds,
      lateIds: [],
      menstruationIds: [],
      ghuslIds: [],
      excusedIds: [],
    });

    const both = await own.atOnce(
      (tx) =>
        saveFloorAttendance(tx, first, floor([first.studentId ?? ""]), MOMENT),
      (tx) => saveFloorAttendance(tx, second, floor([]), MOMENT),
    );

    expect(both.sooner).toEqual({ ok: true, value: 1 });
    expect(both.later).toEqual(FLOOR_CHANGED);
    const kept = await readStoredCount(db, activityId, DAY);
    expect(kept?.marks[first.studentId ?? ""]).toEqual({
      isAbsent: false,
      note: "",
    });
    const floors = await db
      .select()
      .from(dormFloorAttendances)
      .where(eq(dormFloorAttendances.countId, kept?.id ?? ""));
    expect(floors).toHaveLength(1);
  });
});

describe("two activities saving Mandi wajib for one resident at the same moment", () => {
  it("keeps one: the other waits, then is told the resident used up Mandi wajib this month", async () => {
    const db = own.db;
    await db
      .insert(academicPeriods)
      .values({
        startYear: 2026,
        term: "odd",
        startsOn: "2026-08-01",
        endsOn: "2027-01-31",
      })
      .onConflictDoNothing();
    const program = await addTestProgram(db, "Prodi Uji Mandi Sekaligus");
    const roomId = await addTestRoom(db, {
      dorm: "dana_rakca",
      floor: 5,
      number: "512",
    });
    const resident = async (nim: string) => {
      const studentId = await addTestStudent(db, program, {
        nim,
        name: `Penghuni Uji ${nim}`,
        sex: "male",
        religion: "islam",
      });
      await db.insert(dormRoomPlaces).values({ studentId, roomId });
      return studentId;
    };
    const commanderId = await resident("9990030011");
    const commander = await addTestActor(
      db,
      "Komandan Uji 9990030011",
      ["student"],
      commanderId,
    );
    const budi = await resident("9990030012");
    const activity = (day: string) =>
      addTestActivity(db, commander.id, {
        versions: [
          {
            pattern: "once",
            startsOn: day,
            endsOn: day,
            startTime: "12:00",
            endTime: "12:30",
            byFloorCommanders: true,
            allowsMenstruation: true,
            allowsGhusl: true,
          },
        ],
      });
    const earlier = await activity("2026-10-01");
    const [count] = await db
      .insert(dormAttendanceCounts)
      .values({
        activityId: earlier,
        day: "2026-10-01",
        savedBy: commander.id,
        savedAt: new Date(),
        announcedBy: commander.id,
        announcedAt: new Date(),
      })
      .returning({ id: dormAttendanceCounts.id });
    await db.insert(dormAttendanceMarks).values({
      countId: count?.id ?? "",
      studentId: budi,
      isAbsent: false,
      note: "",
      reason: "ghusl",
    });
    const morning = await activity(DAY);
    const evening = await activity(DAY);
    const floor = (activityId: string): FloorAttendanceInput => ({
      activityId,
      day: DAY,
      floor: { dorm: "dana_rakca", floor: 5 },
      version: 0,
      presentIds: [commanderId],
      lateIds: [],
      menstruationIds: [],
      ghuslIds: [budi],
      excusedIds: [],
    });

    const both = await own.atOnce(
      (tx) => saveFloorAttendance(tx, commander, floor(morning), MOMENT),
      (tx) => saveFloorAttendance(tx, commander, floor(evening), MOMENT),
    );

    expect(both.sooner).toEqual({ ok: true, value: 1 });
    expect(both.later).toEqual(GHUSL_USED_UP);
    const kept = await readStoredCount(db, evening, DAY);
    expect(kept?.marks[budi]).toBeUndefined();
  });
});
