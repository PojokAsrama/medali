// Sample Tahun akademik of this file: 7492 to 7492.
// Sample NIMs of this file: 9990020000 to 9990020099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormAttendanceChanges,
  dormAttendanceCounts,
  dormAttendanceMarks,
  dormFloorAttendances,
  dormFloorCommanderChoices,
  dormRoomPlaces,
  type students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { DormId } from "@/dorms/dorms";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import type { Religion } from "@/religions";
import { loadActivitiesView } from "./activities-view";
import { NOT_A_PARTICIPANT } from "./count-messages";
import { loadCountPanel } from "./count-panel-view";
import { readStoredCount } from "./count-store";
import { readDailyActivities } from "./daily-activities";
import { readDayAttendance } from "./day-attendance";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import {
  FLOOR_CHANGED,
  FLOOR_NOT_STARTED,
  GHUSL_USED_UP,
  NOT_BY_COMMANDERS,
  NOT_FLOOR_COMMANDER,
  NOT_ITS_DAY,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import { readFloorPanel, readFloorPanels } from "./floor-attendance-panel";
import { NO_SIGHT, type ReasonSight } from "./floor-choices";
import { readReasonSight } from "./reason-sight";
import { readOwnAttendance } from "./resident-attendance";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor, EVERYONE, type TestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/* Angkatan 7492 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7492 = {
  startYear: 7492,
  term: "odd",
  startsOn: "7492-08-01",
  endsOn: "7493-01-31",
} as const;
const DAY = "7492-10-12";
// 12:10 on campus on 12 October 7492: the Apel runs.
const MOMENT = new Date("7492-10-12T05:10:00Z");
const ONE_OFF = {
  name: "Apel siang uji",
  category: "roll_call",
  pattern: "once",
  startsOn: DAY,
  endsOn: DAY,
  startTime: "12:00",
  endTime: "12:30",
  byFloorCommanders: true,
} as const;
/** Its Agama peserta: the trial is for the Muslim residents. */
const RELIGIONS: Religion[] = ["islam"];

interface Records {
  /** The resident of Dana Rakca 334, commander of floor 3. */
  commander: TestActor;
  /** Muslim residents of floor 3 of Dana Rakca. */
  ani: string;
  budi: string;
  /** A resident of floor 3 who is not Muslim. */
  other: string;
  /** A Muslim resident of floor 4 of Dana Rakca. */
  upstairs: string;
  activityId: string;
}

type Resident = Partial<typeof students.$inferInsert>;

/** What the activity of the records allows beyond Hadir, Telat and Tidak hadir. */
const NO_REASONS = { allowsMenstruation: false, allowsGhusl: false };

async function addRecords(
  db: Database,
  allows: typeof NO_REASONS = NO_REASONS,
): Promise<Records> {
  await db.insert(academicPeriods).values(ODD_7492);
  const program = await addTestProgram(db, "Prodi Uji Presensi Lantai");
  const rooms = new Map<string, string>();
  async function resident(
    nim: string,
    room: string,
    more: Resident = {},
    dorm: DormId = "dana_rakca",
  ) {
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: dorm === "dana_rakca" ? "male" : "female",
      cohortYear: 7492,
      religion: "islam",
      ...more,
    });
    const key = `${dorm} ${room}`;
    const roomId =
      rooms.get(key) ??
      (await addTestRoom(db, {
        dorm,
        floor: Number(room.charAt(0)),
        number: room,
        capacity: 12,
      }));
    rooms.set(key, roomId);
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return studentId;
  }
  const commanderId = await resident("9990020001", "334");
  const commander = await addTestActor(
    db,
    "Komandan Uji",
    ["student"],
    commanderId,
  );
  // Room 334 is the commander room of floor 3 that day.
  await db.insert(dormFloorCommanderChoices).values({
    dorm: "dana_rakca",
    floor: 3,
    day: DAY,
    room: "334",
    chosenBy: commander.id,
    chosenAt: new Date(),
  });
  return {
    commander,
    ani: await resident("9990020002", "301"),
    budi: await resident("9990020003", "302"),
    other: await resident("9990020004", "301", { religion: "catholic" }),
    upstairs: await resident("9990020005", "401"),
    activityId: await addTestActivity(db, commander.id, {
      versions: [{ ...ONE_OFF, religions: RELIGIONS, ...allows }],
    }),
  };
}

function floorOf(
  records: Records,
  more: Partial<FloorAttendanceInput> = {},
): FloorAttendanceInput {
  return {
    activityId: records.activityId,
    day: DAY,
    floor: { dorm: "dana_rakca", floor: 3 },
    version: 0,
    presentIds: [records.ani],
    lateIds: [],
    menstruationIds: [],
    ghuslIds: [],
    excusedIds: [],
    ...more,
  };
}

function logOf(db: Database, countId: string) {
  return db
    .select()
    .from(dormAttendanceChanges)
    .where(eq(dormAttendanceChanges.countId, countId));
}

describe("saveFloorAttendance", () => {
  it("keeps the ticked Hadir and every other Muslim resident of the floor Tidak hadir, announced at once, with who saved the floor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: 1 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.announcedBy).toBe("Komandan Uji");
      expect(kept?.marks).toEqual({
        [records.ani]: { isAbsent: false, note: "" },
        [records.budi]: { isAbsent: true, note: "" },
        [records.commander.studentId ?? ""]: { isAbsent: true, note: "" },
      });
      const floors = await db
        .select()
        .from(dormFloorAttendances)
        .where(eq(dormFloorAttendances.countId, kept?.id ?? ""));
      expect(floors).toMatchObject([
        {
          dorm: "dana_rakca",
          floor: 3,
          version: 1,
          savedBy: records.commander.id,
        },
      ]);
      expect(await logOf(db, kept?.id ?? "")).toEqual([]);
    });
  });

  it("keeps one chosen Telat as Hadir with the reason Telat, counted Hadir for staff", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { lateIds: [records.budi] }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: 1 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.marks[records.budi]).toEqual({
        isAbsent: false,
        note: "",
        reason: "late",
      });
      const day = await readDayAttendance(db, DAY, EVERYONE);
      expect(day[records.activityId]).toMatchObject({ present: 2, absent: 1 });
    });
  });

  it("refuses Telat for someone who does not live on the floor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { lateIds: [records.upstairs] }),
        MOMENT,
      );

      expect(saved).toEqual(NOT_A_PARTICIPANT);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });

  it("logs a change after the first save, with the floor's marks before and after", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );

      const changed = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { version: 1, presentIds: [records.budi] }),
        MOMENT,
      );

      expect(changed).toEqual({ ok: true, value: 2 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      const log = await logOf(db, kept?.id ?? "");
      const commanderId = records.commander.studentId ?? "";
      expect(log).toHaveLength(1);
      expect(log[0]?.marksBefore).toEqual({
        [records.budi]: { isAbsent: true, note: "" },
        [commanderId]: { isAbsent: true, note: "" },
      });
      expect(log[0]?.marksAfter).toEqual({
        [records.ani]: { isAbsent: true, note: "" },
        [commanderId]: { isAbsent: true, note: "" },
      });
    });
  });

  it("refuses a form opened on another save of the floor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );

      expect(
        await saveFloorAttendance(
          db,
          records.commander,
          floorOf(records),
          MOMENT,
        ),
      ).toEqual(FLOOR_CHANGED);
    });
  });

  it("refuses a resident of another room, and a BAM member, even one who lives in the commander room", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const resident = await addTestActor(
        db,
        "Penghuni Uji",
        ["student"],
        records.ani,
      );
      // The commander's own account, had it a BAM role in place of Mahasiswa
      // that may not fill any floor.
      const bam: TestActor = {
        ...records.commander,
        roles: ["bam_compliance"],
      };

      for (const actor of [resident, bam]) {
        expect(
          await saveFloorAttendance(db, actor, floorOf(records), MOMENT),
        ).toEqual(NOT_FLOOR_COMMANDER);
      }
    });
  });

  it("refuses a commander sending the attendance of another floor or another dorm", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const otherFloor = { dorm: "dana_rakca", floor: 4 } as const;
      const otherDorm = { dorm: "cipta_bakti", floor: 3 } as const;

      for (const floor of [otherFloor, otherDorm]) {
        expect(
          await saveFloorAttendance(
            db,
            records.commander,
            floorOf(records, { floor, presentIds: [] }),
            MOMENT,
          ),
        ).toEqual(NOT_FLOOR_COMMANDER);
      }
    });
  });

  it("refuses a tick of someone who does not live on the floor or is not Muslim", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);

      for (const id of [records.upstairs, records.other]) {
        expect(
          await saveFloorAttendance(
            db,
            records.commander,
            floorOf(records, { presentIds: [id] }),
            MOMENT,
          ),
        ).toEqual(NOT_A_PARTICIPANT);
      }
    });
  });

  it("refuses before the activity starts and on another day", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const before = new Date("7492-10-12T04:59:00Z");
      const nextDay = new Date("7492-10-13T05:10:00Z");

      expect(
        await saveFloorAttendance(
          db,
          records.commander,
          floorOf(records),
          before,
        ),
      ).toEqual(FLOOR_NOT_STARTED);
      expect(
        await saveFloorAttendance(
          db,
          records.commander,
          floorOf(records),
          nextDay,
        ),
      ).toEqual(NOT_ITS_DAY);
    });
  });

  it("refuses an activity whose attendance BAM counts", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const counted = await addTestActivity(db, records.commander.id, {
        versions: [{ ...ONE_OFF, byFloorCommanders: false }],
      });

      expect(
        await saveFloorAttendance(
          db,
          records.commander,
          floorOf(records, { activityId: counted }),
          MOMENT,
        ),
      ).toEqual(NOT_BY_COMMANDERS);
    });
  });
});

/** "Penghitungan kehadiran" of DAY for staff who may fill any floor, on `floor`. */
async function staffPanel(
  db: Database,
  floor: CommandedFloor,
  moment: Date,
  sight: ReasonSight = NO_SIGHT,
) {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const activities = await readDailyActivities(db, DAY);
  return loadCountPanel(db, activities, DAY, null, now, {
    floor,
    dorms: ["dana_rakca", "cipta_bakti"],
    sight,
  });
}

describe("saveFloorAttendance by staff who may fill any floor", () => {
  it.each(["bam_kabid_sisfo", "dorm_manager", "bam_bphk"] satisfies RoleId[])(
    "lets %s fill a floor they live on nowhere, announced at once, with who saved it, and logs a later change",
    async (role) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const staff = await addTestActor(db, "Staf Uji", [role]);
        const upstairs = { dorm: "dana_rakca", floor: 4 } as const;

        const saved = await saveFloorAttendance(
          db,
          staff,
          floorOf(records, { floor: upstairs, presentIds: [records.upstairs] }),
          MOMENT,
        );
        const changed = await saveFloorAttendance(
          db,
          staff,
          floorOf(records, { floor: upstairs, version: 1, presentIds: [] }),
          MOMENT,
        );

        expect(saved).toEqual({ ok: true, value: 1 });
        expect(changed).toEqual({ ok: true, value: 2 });
        const kept = await readStoredCount(db, records.activityId, DAY);
        expect(kept?.announcedBy).toBe("Staf Uji");
        expect(kept?.marks[records.upstairs]).toEqual({
          isAbsent: true,
          note: "",
        });
        expect(await logOf(db, kept?.id ?? "")).toHaveLength(1);
        expect(await staffPanel(db, upstairs, MOMENT)).toMatchObject({
          kind: "floors",
          floor: {
            kind: "open",
            floor: upstairs,
            choices: { [records.upstairs]: "absent" },
            kept: { version: 2, savedBy: "Staf Uji" },
          },
        });
      });
    },
  );

  it.each(["bam_compliance", "bam_health", "head_of_unit"] satisfies RoleId[])(
    "refuses a hand-made save by %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const other = await addTestActor(db, "Bukan Pengisi", [role]);

        expect(
          await saveFloorAttendance(db, other, floorOf(records), MOMENT),
        ).toEqual(NOT_FLOOR_COMMANDER);
        expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
      });
    },
  );

  it("refuses staff a hand-made save of floor 1, which has no floor commander", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const staff = await addTestActor(db, "Staf Uji", ["bam_bphk"]);
      const ground = { dorm: "dana_rakca", floor: 1 } as const;

      expect(
        await saveFloorAttendance(
          db,
          staff,
          floorOf(records, { floor: ground, presentIds: [] }),
          MOMENT,
        ),
      ).toEqual(NOT_FLOOR_COMMANDER);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });

  it("keeps the same rules of the date and the start time for staff", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const staff = await addTestActor(db, "Staf Uji", ["dorm_manager"]);
      const before = new Date("7492-10-12T04:59:00Z");
      const nextDay = new Date("7492-10-13T05:10:00Z");

      expect(
        await saveFloorAttendance(db, staff, floorOf(records), before),
      ).toEqual(FLOOR_NOT_STARTED);
      expect(
        await saveFloorAttendance(db, staff, floorOf(records), nextDay),
      ).toEqual(NOT_ITS_DAY);
      const floor = floorOf(records).floor;
      expect(await staffPanel(db, floor, before)).toMatchObject({
        floor: { kind: "not_started" },
      });
      expect(await staffPanel(db, floor, nextDay)).toMatchObject({
        floor: { kind: "not_its_day" },
      });
    });
  });
});

describe("a repeating activity whose Berlaku mulai is an earlier day", () => {
  async function addRoutine(db: Database, records: Records) {
    return addTestActivity(db, records.commander.id, {
      versions: [
        {
          ...ONE_OFF,
          name: "Apel siang rutin uji",
          pattern: "daily",
          startsOn: "7492-10-01",
          endsOn: null,
          religions: RELIGIONS,
        },
      ],
    });
  }

  it("gives the floor commander's panel today's date, and saves it under that date", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const activityId = await addRoutine(db, records);

      const panels = await readFloorPanels(db, records.commander, MOMENT);
      const panel = panels.find((one) => one.activity.id === activityId);

      expect(panel).toMatchObject({ kind: "open", day: DAY });
      const day = panel?.kind === "open" ? panel.day : "";
      expect(
        await saveFloorAttendance(
          db,
          records.commander,
          floorOf(records, { activityId, day }),
          MOMENT,
        ),
      ).toEqual({ ok: true, value: 1 });
      expect(await readStoredCount(db, activityId, DAY)).not.toBeNull();
    });
  });

  it("gives staff's panel of a floor today's date, and saves it under that date", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const activityId = await addRoutine(db, records);
      const staff = await addTestActor(db, "Staf Uji", ["dorm_manager"]);
      const upstairs = { dorm: "dana_rakca", floor: 4 } as const;
      const now = { day: campusDay(MOMENT), time: campusTime(MOMENT) };
      const activities = await readDailyActivities(db, DAY);
      const activity = activities.find((one) => one.id === activityId);
      if (!activity) throw new Error("The activity is not held that day.");

      const panel = await readFloorPanel(
        db,
        activity,
        upstairs,
        DAY,
        now,
        NO_SIGHT,
        "every_religion",
      );

      expect(panel).toMatchObject({ kind: "open", day: DAY });
      const day = panel.kind === "open" ? panel.day : "";
      expect(
        await saveFloorAttendance(
          db,
          staff,
          floorOf(records, {
            activityId,
            day,
            floor: upstairs,
            presentIds: [records.upstairs],
          }),
          MOMENT,
        ),
      ).toEqual({ ok: true, value: 1 });
      expect(await readStoredCount(db, activityId, DAY)).not.toBeNull();
    });
  });
});

describe("readFloorPanels", () => {
  it("gives a floor commander Presensi lantai of their own floor, those kept Hadir ticked, once the activity has started", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );

      const [panel] = await readFloorPanels(db, records.commander, MOMENT);

      expect(panel).toMatchObject({
        kind: "open",
        floor: { dorm: "dana_rakca", floor: 3 },
        choices: { [records.ani]: "present", [records.budi]: "absent" },
        kept: { version: 1, savedBy: "Komandan Uji" },
      });
      const ids =
        panel?.kind === "open"
          ? panel.residents.map((resident) => resident.id)
          : [];
      expect(ids.sort()).toEqual(
        [records.ani, records.budi, records.commander.studentId].sort(),
      );
    });
  });

  it("says before the activity starts that it is not open yet", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const before = new Date("7492-10-12T04:59:00Z");

      expect(
        await readFloorPanels(db, records.commander, before),
      ).toMatchObject([{ kind: "not_started" }]);
    });
  });

  it("gives nothing to a resident who commands no floor", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const resident = { roles: ["student" as const], studentId: records.ani };

      expect(await readFloorPanels(db, resident, MOMENT)).toEqual([]);
    });
  });
});

describe("what staff and residents see of a floor's attendance", () => {
  // 13:00 on campus on 12 October 7492: the Apel is over.
  const AFTER = new Date("7492-10-12T06:00:00Z");

  it("counts the floors filled in Hadir and Kehadiran, and a floor not filled yet for no one", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );

      const day = await readDayAttendance(db, DAY, EVERYONE);

      const attendance = day[records.activityId];
      expect(attendance).toMatchObject({
        announcedBy: "Komandan Uji",
        present: 1,
        absent: 2,
      });
      const absentIds = attendance?.marked.map((row) => row.studentId);
      expect(absentIds?.sort()).toEqual(
        [records.budi, records.commander.studentId].sort(),
      );
    });
  });

  it("shows a resident Hadir or Tidak hadir in Riwayat once their floor is filled and the activity is over, and nothing while it is not filled", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );
      const resident = (studentId: string) => ({
        roles: ["student" as const],
        studentId,
      });

      const filled = await readOwnAttendance(db, resident(records.ani), AFTER);
      const notFilled = await readOwnAttendance(
        db,
        resident(records.upstairs),
        AFTER,
      );

      expect(filled).toMatchObject({
        kind: "shown",
        attendance: { present: 1, absent: 0 },
      });
      const entry = (answer: typeof filled) =>
        answer.kind === "shown"
          ? answer.attendance.history.find(
              (row) => row.activityId === records.activityId,
            )
          : undefined;
      expect(entry(filled)).toMatchObject({ status: "present" });
      expect(notFilled).toMatchObject({
        kind: "shown",
        attendance: { present: 0, absent: 0 },
      });
      expect(entry(notFilled)).toBeUndefined();
    });
  });
});

describe("Riwayat of a resident Tidak hadir at an activity the floor commanders fill", () => {
  it("offers no Kirim klarifikasi", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records),
        MOMENT,
      );
      const after = new Date("7492-10-12T06:00:00Z");

      const answer = await readOwnAttendance(
        db,
        { roles: ["student"], studentId: records.budi },
        after,
      );

      const entry =
        answer.kind === "shown"
          ? answer.attendance.history.find(
              (row) => row.activityId === records.activityId,
            )
          : undefined;
      expect(entry).toMatchObject({
        status: "absent",
        clarification: { action: null },
      });
    });
  });
});

/**
 * A BAM - Kordum who lives in a floor 1 room of `dorm`, or in no room for
 * null.
 */
async function addKordum(
  db: Database,
  nim: string,
  dorm: "dana_rakca" | "cipta_bakti" | null,
): Promise<TestActor> {
  const program = await addTestProgram(db, `Prodi Uji Kordum ${nim}`);
  const studentId = await addTestStudent(db, program, {
    nim,
    name: `Kordum Uji ${nim}`,
    sex: dorm === "cipta_bakti" ? "female" : "male",
    cohortYear: 7492,
  });
  if (dorm !== null) {
    const number = dorm === "dana_rakca" ? "191" : "192";
    const roomId = await addTestRoom(db, { dorm, floor: 1, number });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
  }
  return addTestActor(db, "Kordum Uji", ["student", "bam_kordum"], studentId);
}

describe("saveFloorAttendance by BAM - Kordum", () => {
  it("lets Kordum fill a floor of the dorm they live in, announced at once, with who saved it, and logs a later change", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const kordum = await addKordum(db, "9990020050", "dana_rakca");
      const upstairs = { dorm: "dana_rakca", floor: 4 } as const;

      const saved = await saveFloorAttendance(
        db,
        kordum,
        floorOf(records, { floor: upstairs, presentIds: [records.upstairs] }),
        MOMENT,
      );
      const changed = await saveFloorAttendance(
        db,
        kordum,
        floorOf(records, { floor: upstairs, version: 1, presentIds: [] }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: 1 });
      expect(changed).toEqual({ ok: true, value: 2 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.announcedBy).toBe("Kordum Uji");
      expect(await logOf(db, kept?.id ?? "")).toHaveLength(1);
    });
  });

  it("refuses a hand-made save by Kordum for a floor of the other dorm", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const kordum = await addKordum(db, "9990020051", "cipta_bakti");

      expect(
        await saveFloorAttendance(db, kordum, floorOf(records), MOMENT),
      ).toEqual(NOT_FLOOR_COMMANDER);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });

  it("refuses a save by Kordum who has no room in Cipta Bakti or Dana Rakca that day", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const kordum = await addKordum(db, "9990020052", null);

      expect(
        await saveFloorAttendance(db, kordum, floorOf(records), MOMENT),
      ).toEqual(NOT_FLOOR_COMMANDER);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });

  it("offers Kordum in Penghitungan kehadiran only the floors of the dorm they live in, even when another floor is asked for", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const kordum = await addKordum(db, "9990020053", "cipta_bakti");
      const now = { day: campusDay(MOMENT), time: campusTime(MOMENT) };

      const view = await loadActivitiesView(
        db,
        {
          view: "harian",
          day: DAY,
          page: 1,
          counted: records.activityId,
          floor: { dorm: "dana_rakca", floor: 3 },
        },
        {
          actor: kordum,
          visible: EVERYONE,
          mayCount: true,
          mayFillFloors: true,
          attendanceVisible: null,
          now,
        },
      );

      expect(view).toMatchObject({
        view: "harian",
        count: { kind: "floors", dorms: ["cipta_bakti"], floor: null },
      });
    });
  });
});

const BOTH_REASONS = { allowsMenstruation: true, allowsGhusl: true };

/** A Muslim resident of Cipta Bakti room 312, on floor 3. */
async function addPutri(db: Database, nim: string): Promise<string> {
  const program = await addTestProgram(db, `Prodi Uji Putri ${nim}`);
  const studentId = await addTestStudent(db, program, {
    nim,
    name: `Penghuni Putri Uji ${nim}`,
    sex: "female",
    cohortYear: 7492,
    religion: "islam",
  });
  const roomId = await addTestRoom(db, {
    dorm: "cipta_bakti",
    floor: 3,
    number: "312",
  });
  await db.insert(dormRoomPlaces).values({ studentId, roomId });
  return studentId;
}

/** A Mandi wajib of the student in an announced count of another activity on `day`. */
async function addEarlierGhusl(
  db: Database,
  records: Records,
  studentId: string,
  day: string,
): Promise<void> {
  const activityId = await addTestActivity(db, records.commander.id, {
    versions: [{ ...ONE_OFF, startsOn: day, endsOn: day, ...BOTH_REASONS }],
  });
  const saved = {
    savedBy: records.commander.id,
    savedAt: new Date(),
    announcedBy: records.commander.id,
    announcedAt: new Date(),
  };
  const [count] = await db
    .insert(dormAttendanceCounts)
    .values({ activityId, day, ...saved })
    .returning({ id: dormAttendanceCounts.id });
  await db.insert(dormAttendanceMarks).values({
    countId: count?.id ?? "",
    studentId,
    isAbsent: false,
    note: "",
    reason: "ghusl",
  });
}

describe("saveFloorAttendance with Haid and Mandi wajib", () => {
  it("keeps Mandi wajib of a resident of Dana Rakca as Izin, neither Hadir nor Tidak hadir", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, BOTH_REASONS);

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { ghuslIds: [records.budi] }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: 1 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.marks[records.budi]).toEqual({
        isAbsent: false,
        note: "",
        reason: "ghusl",
      });
      const day = await readDayAttendance(db, DAY, EVERYONE);
      expect(day[records.activityId]).toMatchObject({ present: 1, absent: 1 });
    });
  });

  it("refuses Mandi wajib on an activity without Boleh Mandi wajib, and keeps nothing", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, {
        allowsMenstruation: true,
        allowsGhusl: false,
      });

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { ghuslIds: [records.budi] }),
        MOMENT,
      );

      expect(saved).toEqual(REASON_NOT_ALLOWED);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });

  it("refuses Haid for a resident of Dana Rakca, even on an activity with Boleh Haid", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, BOTH_REASONS);

      const saved = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { menstruationIds: [records.budi] }),
        MOMENT,
      );

      expect(saved).toEqual(REASON_NOT_ALLOWED);
    });
  });

  it("keeps Haid of a resident of Cipta Bakti, filled by Kordum of Cipta Bakti", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, BOTH_REASONS);
      const putri = await addPutri(db, "9990020060");
      const kordum = await addKordum(db, "9990020061", "cipta_bakti");

      const saved = await saveFloorAttendance(
        db,
        kordum,
        floorOf(records, {
          floor: { dorm: "cipta_bakti", floor: 3 },
          presentIds: [],
          menstruationIds: [putri],
        }),
        MOMENT,
      );

      expect(saved).toEqual({ ok: true, value: 1 });
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.marks[putri]).toEqual({
        isAbsent: false,
        note: "",
        reason: "menstruation",
      });
    });
  });

  it("refuses a third Mandi wajib of a resident in one calendar month, and counts none of another month or of the count saved again", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, BOTH_REASONS);
      await addEarlierGhusl(db, records, records.budi, "7492-10-01");
      await addEarlierGhusl(db, records, records.ani, "7492-09-30");
      await addEarlierGhusl(db, records, records.ani, "7492-10-02");

      const once = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { presentIds: [], ghuslIds: [records.budi] }),
        MOMENT,
      );
      const again = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, {
          version: 1,
          presentIds: [],
          ghuslIds: [records.budi, records.ani],
        }),
        MOMENT,
      );
      await addEarlierGhusl(db, records, records.budi, "7492-10-03");
      const third = await saveFloorAttendance(
        db,
        records.commander,
        floorOf(records, { version: 2, ghuslIds: [records.budi] }),
        MOMENT,
      );

      expect(once).toEqual({ ok: true, value: 1 });
      expect(again).toEqual({ ok: true, value: 2 });
      expect(third).toEqual(GHUSL_USED_UP);
      const kept = await readStoredCount(db, records.activityId, DAY);
      expect(kept?.marks[records.ani]?.reason).toBe("ghusl");
    });
  });

  it.each<[string, RoleId[]]>([
    ["a resident outside the commander room", ["student"]],
    ["BAM - Kesehatan", ["student", "bam_health"]],
  ])("refuses a hand-made Haid or Mandi wajib from %s", async (_who, roles) => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db, BOTH_REASONS);
      const sender = await addTestActor(db, "Pengirim Uji", roles);

      const saved = await saveFloorAttendance(
        db,
        sender,
        floorOf(records, { ghuslIds: [records.budi] }),
        MOMENT,
      );

      expect(saved).toEqual(NOT_FLOOR_COMMANDER);
      expect(await readStoredCount(db, records.activityId, DAY)).toBeNull();
    });
  });
});

describe("Haid and Mandi wajib only for those who may see them", () => {
  /** The records, with Budi kept Mandi wajib by the commander of floor 3. */
  async function withGhusl(db: Database): Promise<Records> {
    const records = await addRecords(db, BOTH_REASONS);
    await saveFloorAttendance(
      db,
      records.commander,
      floorOf(records, { ghuslIds: [records.budi] }),
      MOMENT,
    );
    return records;
  }

  async function budiIn(db: Database, records: Records, sight: ReasonSight) {
    const day = await readDayAttendance(db, DAY, EVERYONE, sight);
    const marked = day[records.activityId]?.marked ?? [];
    return marked.find((row) => row.studentId === records.budi);
  }

  it.each<[string, RoleId[]]>([
    ["BAM - Kabid Sisfo", ["bam_kabid_sisfo"]],
    ["Pengelola Asrama", ["dorm_manager"]],
    ["BAM - Kesehatan", ["bam_health"]],
  ])("sends %s Mandi wajib as it is in Rincian", async (_who, roles) => {
    await inTestDatabase(async (db) => {
      const records = await withGhusl(db);
      const staff = await addTestActor(db, "Staf Uji", roles);

      const sight = await readReasonSight(db, staff, DAY);

      expect(await budiIn(db, records, sight)).toMatchObject({
        status: "leave",
        reason: "ghusl",
      });
    });
  });

  it("sends the commander of that floor and Kordum of that dorm Mandi wajib as it is", async () => {
    await inTestDatabase(async (db) => {
      const records = await withGhusl(db);
      const kordum = await addKordum(db, "9990020070", "dana_rakca");

      for (const viewer of [records.commander, kordum]) {
        const sight = await readReasonSight(db, viewer, DAY);
        expect(await budiIn(db, records, sight)).toMatchObject({
          reason: "ghusl",
        });
      }
    });
  });

  it("never sends BAM - BPHK, Kordum of the other dorm or a resident of another floor which it was, only Izin", async () => {
    await inTestDatabase(async (db) => {
      const records = await withGhusl(db);
      const bphk = await addTestActor(db, "BPHK Uji", ["bam_bphk"]);
      const kordum = await addKordum(db, "9990020071", "cipta_bakti");
      const upstairs = await addTestActor(
        db,
        "Penghuni Uji",
        ["student"],
        records.upstairs,
      );

      for (const viewer of [bphk, kordum, upstairs]) {
        const sight = await readReasonSight(db, viewer, DAY);
        const day = await readDayAttendance(db, DAY, EVERYONE, sight);
        const row = await budiIn(db, records, sight);
        expect(row).toMatchObject({ status: "leave" });
        expect(row?.reason).toBeUndefined();
        expect(JSON.stringify(day)).not.toContain("ghusl");
      }
    });
  });

  it("shows BAM - BPHK the kept Mandi wajib as Izin in Penghitungan kehadiran, and Kabid Sisfo as it is", async () => {
    await inTestDatabase(async (db) => {
      const records = await withGhusl(db);
      await addEarlierGhusl(db, records, records.ani, "7492-10-01");
      await addEarlierGhusl(db, records, records.ani, "7492-10-02");
      const floor = { dorm: "dana_rakca", floor: 3 } as const;
      const kabid = await addTestActor(db, "Kabid Uji", ["bam_kabid_sisfo"]);

      const hidden = await staffPanel(db, floor, MOMENT);
      const seen = await staffPanel(
        db,
        floor,
        MOMENT,
        await readReasonSight(db, kabid, DAY),
      );

      expect(hidden).toMatchObject({
        floor: {
          seesReasons: false,
          choices: { [records.budi]: "excused" },
          ghuslUsedUp: [],
        },
      });
      expect(JSON.stringify(hidden)).not.toContain('"ghusl"');
      expect(seen).toMatchObject({
        floor: {
          seesReasons: true,
          choices: { [records.budi]: "ghusl" },
          ghuslUsedUp: [records.ani],
        },
      });
    });
  });

  it("lets BAM - BPHK keep a kept Mandi wajib as Izin, but refuses them a new one or Izin for anyone else", async () => {
    await inTestDatabase(async (db) => {
      const records = await withGhusl(db);
      const bphk = await addTestActor(db, "BPHK Uji", ["bam_bphk"]);
      const kept = (more: Partial<FloorAttendanceInput>) =>
        saveFloorAttendance(
          db,
          bphk,
          floorOf(records, { version: 1, ...more }),
          MOMENT,
        );

      expect(await kept({ ghuslIds: [records.budi] })).toEqual(
        REASON_NOT_ALLOWED,
      );
      expect(await kept({ presentIds: [], excusedIds: [records.ani] })).toEqual(
        REASON_NOT_ALLOWED,
      );
      expect(await kept({ excusedIds: [records.budi] })).toEqual({
        ok: true,
        value: 2,
      });
      const count = await readStoredCount(db, records.activityId, DAY);
      expect(count?.marks[records.budi]?.reason).toBe("ghusl");
    });
  });
});
