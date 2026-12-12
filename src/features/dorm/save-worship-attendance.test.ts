// Sample Tahun akademik of this file: 7522 to 7522.
// Sample NIMs of this file: 9990091500 to 9990091599.
import { describe, expect, it } from "vitest";
import { campusTime } from "@/academic-periods/campus-clock";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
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
import { readStoredCount } from "./count-store";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import { NOT_WORSHIP_FILLER } from "./floor-attendance-messages";
import { readFloorPanels } from "./floor-attendance-panel";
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
