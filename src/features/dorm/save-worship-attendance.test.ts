// Sample Tahun akademik of this file: 7522 to 7522.
// Sample NIMs of this file: 9990091500 to 9990091599.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusTime } from "@/academic-periods/campus-clock";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormActivityVersions,
  dormFloorCommanderChoices,
  dormRoomPlaces,
  type students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import type { CommandedFloor, CommanderDorm } from "@/dorms/floor-commanders";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { loadActivitiesView } from "./activities-view";
import { NOT_A_PARTICIPANT } from "./count-messages";
import { readStoredCount } from "./count-store";
import { readDayAttendance } from "./day-attendance";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import {
  FLOOR_CHANGED,
  GHUSL_USED_UP,
  NOT_FLOOR_COMMANDER,
  NOT_WORSHIP_FILLER,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import { readFloorPanels } from "./floor-attendance-panel";
import { readReasonSight } from "./reason-sight";
import { saveFloorAttendance } from "./save-floor-attendance";
import { addTestActivity } from "./test-activities";
import { addTestActor, EVERYONE, type TestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/* Angkatan 7522 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7522 = {
  startYear: 7522,
  term: "odd",
  startsOn: "7522-08-01",
  endsOn: "7523-01-31",
} as const;
const DAY = "7522-10-12";
// 12:10 on campus on 12 October 7522: the activity runs.
const MOMENT = new Date("7522-10-12T05:10:00Z");
const PUTRA: CommandedFloor = { dorm: "dana_rakca", floor: 3 };
const PUTRI: CommandedFloor = { dorm: "cipta_bakti", floor: 3 };
const ROOMS: Record<CommanderDorm, string> = {
  dana_rakca: "377",
  cipta_bakti: "378",
};

type Agama = typeof students.$inferInsert.religion;

interface Records {
  /** A Muslim resident of Dana Rakca 377, commander of floor 3. */
  commander: TestActor;
  /** Residents of floor 3 of Dana Rakca, by Agama. */
  muslim: string;
  protestant: string;
  catholic: string;
  hindu: string;
  confucian: string;
  /** One whose Agama is not recorded. */
  unknown: string;
  /** A Muslim resident of floor 3 of Cipta Bakti. */
  putri: string;
  /** A worship activity with Presensi oleh komandan lantai, for Semua agama. */
  worshipId: string;
  /** The same of Kategori Apel. */
  rollCallId: string;
}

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

async function addRecords(db: Database): Promise<Records> {
  await db.insert(academicPeriods).values(ODD_7522);
  const program = await addTestProgram(db, "Prodi Uji Presensi Ibadah");
  const roomIds: Record<CommanderDorm, string> = {
    dana_rakca: await addTestRoom(db, {
      dorm: "dana_rakca",
      floor: 3,
      number: ROOMS.dana_rakca,
      capacity: 12,
    }),
    cipta_bakti: await addTestRoom(db, {
      dorm: "cipta_bakti",
      floor: 3,
      number: ROOMS.cipta_bakti,
      capacity: 12,
    }),
  };
  async function resident(
    nim: string,
    religion: Agama,
    dorm: CommanderDorm = "dana_rakca",
  ) {
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: dorm === "dana_rakca" ? "male" : "female",
      cohortYear: 7522,
      religion,
    });
    const roomId = roomIds[dorm];
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
    return studentId;
  }
  const commanderId = await resident("9990091501", "islam");
  const commander = await addTestActor(
    db,
    "Komandan Uji",
    ["student"],
    commanderId,
  );
  await db.insert(dormFloorCommanderChoices).values({
    ...PUTRA,
    day: DAY,
    room: ROOMS.dana_rakca,
    chosenBy: commander.id,
    chosenAt: new Date(),
  });
  return {
    commander,
    muslim: await resident("9990091502", "islam"),
    protestant: await resident("9990091503", "protestant"),
    catholic: await resident("9990091504", "catholic"),
    hindu: await resident("9990091505", "hindu"),
    confucian: await resident("9990091506", "confucian"),
    unknown: await resident("9990091507", null),
    putri: await resident("9990091508", "islam", "cipta_bakti"),
    worshipId: await addTestActivity(db, commander.id, {
      versions: [{ ...BY_FLOOR, name: "Doa bersama uji", category: "worship" }],
    }),
    rollCallId: await addTestActivity(db, commander.id, {
      versions: [{ ...BY_FLOOR, name: "Apel uji", category: "roll_call" }],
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
    floor: PUTRA,
    version: 0,
    presentIds: [],
    lateIds: [],
    menstruationIds: [],
    ghuslIds: [],
    excusedIds: [],
    ...more,
  };
}

/** "Penghitungan kehadiran" of the activity as the account sees it, on `floor`. */
async function countOf(
  db: Database,
  actor: TestActor,
  activityId: string,
  floor: CommandedFloor | null = PUTRA,
) {
  const view = await loadActivitiesView(
    db,
    { view: "harian", day: DAY, page: 1, counted: activityId, floor },
    {
      actor,
      visible: EVERYONE,
      mayCount: true,
      mayFillFloors: true,
      attendanceVisible: null,
      now: { day: DAY, time: campusTime(MOMENT) },
    },
  );
  return view.view === "harian" ? view.count : null;
}

const BOTH_DORMS = ["dana_rakca", "cipta_bakti"];

describe("a worship activity filled by floor, for those who fill other activities", () => {
  it("refuses a save of the floor's commander, of BAM - Kordum who lives there and of BAM - BPHK, and keeps nothing", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { commander, worshipId } = records;
      const kordum: TestActor = {
        ...commander,
        roles: ["student", "bam_kordum"],
      };
      const bphk = await addTestActor(db, "BPHK Uji", ["bam_bphk"]);

      for (const actor of [commander, kordum, bphk]) {
        expect(
          await saveFloorAttendance(
            db,
            actor,
            floorOf(worshipId, { presentIds: [records.muslim] }),
            MOMENT,
          ),
        ).toEqual(NOT_WORSHIP_FILLER);
      }
      expect(await readStoredCount(db, worshipId, DAY)).toBeNull();
    });
  });

  it("lets the same three fill an activity of another Kategori as before", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { commander, rollCallId } = records;
      const kordum: TestActor = {
        ...commander,
        roles: ["student", "bam_kordum"],
      };
      const bphk = await addTestActor(db, "BPHK Uji", ["bam_bphk"]);

      for (const [version, actor] of [commander, kordum, bphk].entries()) {
        expect(
          await saveFloorAttendance(
            db,
            actor,
            floorOf(rollCallId, { version, presentIds: [records.protestant] }),
            MOMENT,
          ),
        ).toEqual({ ok: true, value: version + 1 });
      }
    });
  });

  it("gives the floor's commander Presensi lantai of the other activity only", async () => {
    await inTestDatabase(async (db) => {
      const { commander, rollCallId } = await addRecords(db);

      const panels = await readFloorPanels(db, commander, MOMENT);

      expect(panels.map((panel) => panel.activity.id)).toEqual([rollCallId]);
    });
  });

  it("offers BAM - BPHK nothing to fill in Penghitungan kehadiran, and every floor of the other activity", async () => {
    await inTestDatabase(async (db) => {
      const { worshipId, rollCallId } = await addRecords(db);
      const bphk = await addTestActor(db, "BPHK Uji", ["bam_bphk"]);

      expect(await countOf(db, bphk, worshipId)).toMatchObject({
        kind: "by_commanders",
        activity: { id: worshipId },
      });
      expect(await countOf(db, bphk, rollCallId)).toMatchObject({
        kind: "floors",
        dorms: BOTH_DORMS,
        floor: { kind: "open" },
      });
    });
  });
});

describe("a worship activity filled by floor, for the back-up", () => {
  it.each(["dorm_manager", "bam_kabid_sisfo"] satisfies RoleId[])(
    "lets %s fill every resident of a floor of either dorm",
    async (role) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const { worshipId } = records;
        const staff = await addTestActor(db, "Staf Uji", [role]);
        const save = (more: Partial<FloorAttendanceInput>) =>
          saveFloorAttendance(db, staff, floorOf(worshipId, more), MOMENT);

        const putra = await save({
          presentIds: [records.muslim, records.hindu, records.unknown],
        });
        const putri = await save({ floor: PUTRI, presentIds: [records.putri] });

        expect(putra).toEqual({ ok: true, value: 1 });
        expect(putri).toEqual({ ok: true, value: 1 });
        const kept = await readStoredCount(db, worshipId, DAY);
        expect(Object.keys(kept?.marks ?? {})).toHaveLength(8);
        expect(kept?.marks[records.unknown]?.isAbsent).toBe(false);
        expect(await countOf(db, staff, worshipId)).toMatchObject({
          kind: "floors",
          dorms: BOTH_DORMS,
          floor: { kind: "open", choices: { [records.hindu]: "present" } },
        });
      });
    },
  );
});

describe("a worship activity filled by floor, for the BAM - Kerohanian groups", () => {
  it.each<[RoleId, (records: Records) => string[]]>([
    [
      "bam_spiritual",
      (records) => [records.commander.studentId ?? "", records.muslim],
    ],
    ["bam_spiritual_protestant", (records) => [records.protestant]],
    ["bam_spiritual_catholic", (records) => [records.catholic]],
    [
      "bam_spiritual_hindu_buddhist",
      (records) => [records.hindu, records.confucian],
    ],
  ])(
    "shows %s only the residents of its religions, on a floor of either dorm, and keeps marks of only those",
    async (role, ownOf) => {
      await inTestDatabase(async (db) => {
        const records = await addRecords(db);
        const own = ownOf(records);
        const group = await addTestActor(db, "Kerohanian Uji", [role]);

        const shown = await countOf(db, group, records.worshipId);
        const saved = await saveFloorAttendance(
          db,
          group,
          floorOf(records.worshipId, { presentIds: own.slice(0, 1) }),
          MOMENT,
        );

        if (shown?.kind !== "floors" || shown.floor?.kind !== "open") {
          throw new Error("The floor is not open.");
        }
        expect(shown.dorms).toEqual(BOTH_DORMS);
        const ids = shown.floor.residents.map((resident) => resident.id);
        expect(ids.sort()).toEqual([...own].sort());
        expect(JSON.stringify(shown.floor.residents)).not.toContain("religion");
        expect(saved).toEqual({ ok: true, value: 1 });
        const kept = await readStoredCount(db, records.worshipId, DAY);
        expect(Object.keys(kept?.marks ?? {}).sort()).toEqual([...own].sort());
        expect(kept?.marks[own[0] ?? ""]?.isAbsent).toBe(false);
      });
    },
  );

  it("refuses a hand-made save that names a resident outside the group's religions or one without a recorded religion, and keeps nothing", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const islam = await addTestActor(db, "Kerohanian Uji", ["bam_spiritual"]);

      for (const id of [records.protestant, records.hindu, records.unknown]) {
        expect(
          await saveFloorAttendance(
            db,
            islam,
            floorOf(records.worshipId, { presentIds: [records.muslim, id] }),
            MOMENT,
          ),
        ).toEqual(NOT_A_PARTICIPANT);
      }
      expect(await readStoredCount(db, records.worshipId, DAY)).toBeNull();
    });
  });

  it("refuses a save of a floor without anyone of the group's religions, and announces nothing", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const catholic = await addTestActor(db, "Kerohanian Uji", [
        "bam_spiritual_catholic",
      ]);

      expect(
        await saveFloorAttendance(
          db,
          catholic,
          floorOf(records.worshipId, { floor: PUTRI }),
          MOMENT,
        ),
      ).toEqual(NOT_A_PARTICIPANT);
      expect(await readStoredCount(db, records.worshipId, DAY)).toBeNull();
    });
  });

  it("refuses a group, and offers it nothing, on an activity of another Kategori", async () => {
    await inTestDatabase(async (db) => {
      const { rollCallId, muslim } = await addRecords(db);
      const islam = await addTestActor(db, "Kerohanian Uji", ["bam_spiritual"]);

      expect(
        await saveFloorAttendance(
          db,
          islam,
          floorOf(rollCallId, { presentIds: [muslim] }),
          MOMENT,
        ),
      ).toEqual(NOT_FLOOR_COMMANDER);
      expect(await countOf(db, islam, rollCallId)).toMatchObject({
        kind: "by_commanders",
      });
      expect(await readStoredCount(db, rollCallId, DAY)).toBeNull();
    });
  });

  it("keeps the marks of each group when two fill the same floor, a later change among them", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { worshipId } = records;
      const islam = await addTestActor(db, "Islam Uji", ["bam_spiritual"]);
      const hindu = await addTestActor(db, "Hindu-Buddha Uji", [
        "bam_spiritual_hindu_buddhist",
      ]);
      const save = (actor: TestActor, more: Partial<FloorAttendanceInput>) =>
        saveFloorAttendance(db, actor, floorOf(worshipId, more), MOMENT);

      const first = await save(islam, { presentIds: [records.muslim] });
      const opened = await countOf(db, hindu, worshipId);
      const stale = await save(hindu, { presentIds: [records.hindu] });
      const second = await save(hindu, {
        version: 1,
        presentIds: [records.hindu],
      });
      const changed = await save(islam, {
        version: 2,
        lateIds: [records.muslim],
      });

      expect(first).toEqual({ ok: true, value: 1 });
      // Saved by the other group, but nobody of its own is filled yet.
      expect(opened).toMatchObject({ floor: { kept: { version: 1 } } });
      expect(opened).toHaveProperty("floor.choices", {});
      expect(stale).toEqual(FLOOR_CHANGED);
      expect(second).toEqual({ ok: true, value: 2 });
      expect(changed).toEqual({ ok: true, value: 3 });
      const kept = await readStoredCount(db, worshipId, DAY);
      expect(kept?.marks).toEqual({
        [records.muslim]: { isAbsent: false, note: "", reason: "late" },
        [records.commander.studentId ?? ""]: { isAbsent: true, note: "" },
        [records.hindu]: { isAbsent: false, note: "" },
        [records.confucian]: { isAbsent: true, note: "" },
      });
    });
  });

  it("shows Pengelola Asrama a floor one group filled, the others without a choice yet", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { worshipId } = records;
      const catholic = await addTestActor(db, "Katolik Uji", [
        "bam_spiritual_catholic",
      ]);
      const manager = await addTestActor(db, "Pengelola Uji", ["dorm_manager"]);
      await saveFloorAttendance(
        db,
        catholic,
        floorOf(worshipId, { presentIds: [records.catholic] }),
        MOMENT,
      );

      const shown = await countOf(db, manager, worshipId);

      if (shown?.kind !== "floors" || shown.floor?.kind !== "open") {
        throw new Error("The floor is not open.");
      }
      expect(shown.floor.residents).toHaveLength(7);
      expect(shown.floor.choices).toEqual({ [records.catholic]: "present" });
    });
  });

  it("keeps what a commander filled before the activity became one of Kategori Ibadah, for the group to go on from", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { commander, rollCallId } = records;
      const islam = await addTestActor(db, "Islam Uji", ["bam_spiritual"]);
      await saveFloorAttendance(
        db,
        commander,
        floorOf(rollCallId, { presentIds: [records.muslim, records.catholic] }),
        MOMENT,
      );
      // As a worship activity a commander filled before this rule.
      await db
        .update(dormActivityVersions)
        .set({ category: "worship" })
        .where(eq(dormActivityVersions.activityId, rollCallId));

      const shown = await countOf(db, islam, rollCallId);
      const saved = await saveFloorAttendance(
        db,
        islam,
        floorOf(rollCallId, { version: 1 }),
        MOMENT,
      );

      expect(shown).toMatchObject({
        floor: {
          choices: { [records.muslim]: "present" },
          kept: { savedBy: "Komandan Uji" },
        },
      });
      expect(saved).toEqual({ ok: true, value: 2 });
      const kept = await readStoredCount(db, rollCallId, DAY);
      expect(kept?.marks[records.muslim]?.isAbsent).toBe(true);
      expect(kept?.marks[records.catholic]?.isAbsent).toBe(false);
      expect(kept?.marks[records.unknown]?.isAbsent).toBe(true);
    });
  });
});

/** A Mandi wajib of the student at another worship activity on `day`, filled by `by`. */
async function addEarlierGhusl(
  db: Database,
  by: TestActor,
  studentId: string,
  day: string,
): Promise<void> {
  const activityId = await addTestActivity(db, by.id, {
    versions: [
      { ...BY_FLOOR, category: "worship", startsOn: day, endsOn: day },
    ],
  });
  const saved = await saveFloorAttendance(
    db,
    by,
    floorOf(activityId, { day, ghuslIds: [studentId] }),
    new Date(`${day}T05:10:00Z`),
  );
  if (!saved.ok) throw new Error(saved.error);
}

const OTHER_GROUPS = [
  "bam_spiritual_protestant",
  "bam_spiritual_catholic",
  "bam_spiritual_hindu_buddhist",
] as const satisfies readonly RoleId[];

describe("Haid and Mandi wajib for the BAM - Kerohanian groups", () => {
  it("lets Kerohanian Islam keep Haid in Cipta Bakti and Mandi wajib in Dana Rakca, and shows them as they are", async () => {
    await inTestDatabase(async (db) => {
      const records = await addRecords(db);
      const { worshipId, muslim, putri } = records;
      const islam = await addTestActor(db, "Islam Uji", ["bam_spiritual"]);
      const save = (more: Partial<FloorAttendanceInput>) =>
        saveFloorAttendance(db, islam, floorOf(worshipId, more), MOMENT);

      const ghusl = await save({ ghuslIds: [muslim] });
      const haid = await save({ floor: PUTRI, menstruationIds: [putri] });

      expect(ghusl).toEqual({ ok: true, value: 1 });
      expect(haid).toEqual({ ok: true, value: 1 });
      const kept = await readStoredCount(db, worshipId, DAY);
      expect(kept?.marks[muslim]?.reason).toBe("ghusl");
      expect(kept?.marks[putri]?.reason).toBe("menstruation");
      expect(await countOf(db, islam, worshipId)).toMatchObject({
        floor: { seesReasons: true, choices: { [muslim]: "ghusl" } },
      });
    });
  });

  it("refuses Kerohanian Islam a third Mandi wajib of a resident in one month", async () => {
    await inTestDatabase(async (db) => {
      const { worshipId, muslim } = await addRecords(db);
      const islam = await addTestActor(db, "Islam Uji", ["bam_spiritual"]);
      await addEarlierGhusl(db, islam, muslim, "7522-10-01");
      await addEarlierGhusl(db, islam, muslim, "7522-10-02");

      const third = await saveFloorAttendance(
        db,
        islam,
        floorOf(worshipId, { ghuslIds: [muslim] }),
        MOMENT,
      );

      expect(third).toEqual(GHUSL_USED_UP);
      expect(await readStoredCount(db, worshipId, DAY)).toBeNull();
      expect(await countOf(db, islam, worshipId)).toMatchObject({
        floor: { ghuslUsedUp: [muslim] },
      });
    });
  });

  it("refuses the other groups a hand-made Mandi wajib, and lets them keep one as Izin", async () => {
    await inTestDatabase(async (db) => {
      const { worshipId, hindu } = await addRecords(db);
      const manager = await addTestActor(db, "Pengelola Uji", ["dorm_manager"]);
      const group = await addTestActor(db, "Hindu-Buddha Uji", [
        "bam_spiritual_hindu_buddhist",
      ]);
      const save = (actor: TestActor, more: Partial<FloorAttendanceInput>) =>
        saveFloorAttendance(db, actor, floorOf(worshipId, more), MOMENT);

      const handMade = await save(group, { ghuslIds: [hindu] });
      await save(manager, { ghuslIds: [hindu] });
      const shown = await countOf(db, group, worshipId);
      const kept = await save(group, { version: 1, excusedIds: [hindu] });

      expect(handMade).toEqual(REASON_NOT_ALLOWED);
      expect(shown).toMatchObject({
        floor: { seesReasons: false, choices: { [hindu]: "excused" } },
      });
      expect(JSON.stringify(shown)).not.toContain('"ghusl"');
      expect(kept).toEqual({ ok: true, value: 2 });
      const count = await readStoredCount(db, worshipId, DAY);
      expect(count?.marks[hindu]?.reason).toBe("ghusl");
    });
  });

  it("names Mandi wajib in Rincian to Kerohanian Islam, and only Izin to the other groups", async () => {
    await inTestDatabase(async (db) => {
      const { worshipId, muslim } = await addRecords(db);
      const islam = await addTestActor(db, "Islam Uji", ["bam_spiritual"]);
      await saveFloorAttendance(
        db,
        islam,
        floorOf(worshipId, { ghuslIds: [muslim] }),
        MOMENT,
      );
      const rincianOf = async (actor: TestActor) => {
        const sight = await readReasonSight(db, actor, DAY);
        const day = await readDayAttendance(db, DAY, EVERYONE, sight);
        const marked = day[worshipId]?.marked ?? [];
        return marked.find((row) => row.studentId === muslim);
      };

      expect(await rincianOf(islam)).toMatchObject({
        status: "leave",
        reason: "ghusl",
      });
      for (const role of OTHER_GROUPS) {
        const other = await addTestActor(db, "Kelompok Uji", [role]);
        const row = await rincianOf(other);
        expect(row).toMatchObject({ status: "leave" });
        expect(row?.reason).toBeUndefined();
      }
    });
  });
});
