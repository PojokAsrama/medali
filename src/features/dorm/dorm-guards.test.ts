// Sample Tahun akademik of this file: 8814 to 8814.
// Sample NIMs of this file: 9990096200 to 9990096299.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { may } from "@/auth/access";
import { ROLE_IDS, type RoleId } from "@/auth/role-ids";
import {
  academicPeriods,
  dormGuards,
  dormRoomPlaces,
  students,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import {
  ALREADY_APPOINTED,
  appointGuard,
  NOT_APPOINTER,
  NOT_GUARD_RESIDENT,
  NOT_GUARD_TODAY,
  NOT_ROOMMATE,
  PAST_GUARD,
  pickTomorrowGuard,
  readGuard,
  readStandIns,
  standInGuard,
  TOO_EARLY,
} from "./dorm-guards";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD = {
  startYear: 8814,
  term: "odd",
  startsOn: "8814-08-01",
  endsOn: "8815-01-31",
} as const;
const YESTERDAY = "8814-10-11";
const TODAY = "8814-10-12";
// 12:00 on campus.
const MOMENT = new Date("8814-10-12T05:00:00Z");
const DONE = { ok: true, value: null };

type Db = Parameters<typeof appointGuard>[0];

async function addRecords(db: Db) {
  await db.insert(academicPeriods).values(PERIOD);
  const program = await addTestProgram(db, "Prodi Uji Jaga Asrama");
  const resident = (nim: string) =>
    addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      cohortYear: 8814,
      religion: "islam",
    });
  const ani = await resident("9990096201");
  const budi = await resident("9990096202");
  const outsider = await resident("9990096203");
  await db
    .update(students)
    .set({ status: "on_leave" })
    .where(eq(students.id, outsider));
  const room = await addTestRoom(db, { floor: 2, number: "262" });
  await db
    .insert(dormRoomPlaces)
    .values([ani, budi].map((studentId) => ({ studentId, roomId: room })));
  return {
    ani,
    budi,
    outsider,
    manager: await addTestActor(db, "Pengurus Uji", ["dorm_manager"]),
  };
}

describe("who appoints the Jaga asrama", () => {
  const appointers: RoleId[] = [
    "bam_kordum",
    "bam_kabid_sisfo",
    "dorm_manager",
  ];

  it("is BAM - Kordum, BAM - Kabid Sisfo and Pengelola Asrama only", () => {
    for (const role of ROLE_IDS) {
      expect(may([role], "appoint_dorm_guard")).toBe(appointers.includes(role));
    }
  });
});

describe("appointing the Jaga asrama", () => {
  it("keeps one Jaga a date, and the replaced one with who and when", async () => {
    await inTestDatabase(async (db) => {
      const { ani, budi, manager } = await addRecords(db);
      const appoint = (studentId: string) =>
        appointGuard(db, manager, { day: TODAY, studentId }, MOMENT);
      expect(await appoint(ani)).toEqual(DONE);
      expect(await appoint(budi)).toEqual(DONE);
      expect((await readGuard(db, TODAY))?.id).toBe(budi);
      const [replaced] = await db
        .select()
        .from(dormGuards)
        .where(eq(dormGuards.studentId, ani));
      expect(replaced?.removedBy).toBe(manager.id);
      expect(replaced?.removedAt).not.toBeNull();
    });
  });

  it("is refused for another role, a date gone by and a non-resident", async () => {
    await inTestDatabase(async (db) => {
      const { ani, outsider, manager } = await addRecords(db);
      const other = await addTestActor(db, "Anggota Uji", ["bam_bphk"]);
      const today = { day: TODAY, studentId: ani };
      expect(await appointGuard(db, other, today, MOMENT)).toEqual(
        NOT_APPOINTER,
      );
      expect(
        await appointGuard(db, manager, { ...today, day: YESTERDAY }, MOMENT),
      ).toEqual(PAST_GUARD);
      expect(
        await appointGuard(
          db,
          manager,
          { day: TODAY, studentId: outsider },
          MOMENT,
        ),
      ).toEqual(NOT_GUARD_RESIDENT);
      expect(await readGuard(db, TODAY)).toBeNull();
    });
  });
});

describe("standing in for the Jaga", () => {
  it("is for a roommate only, and keeps who was replaced", async () => {
    await inTestDatabase(async (db) => {
      const { ani, budi, outsider, manager } = await addRecords(db);
      await appointGuard(db, manager, { day: TODAY, studentId: ani }, MOMENT);
      const far = await addTestActor(db, "Jauh Uji", ["student"], outsider);
      expect(await standInGuard(db, far, TODAY, MOMENT)).toEqual(NOT_ROOMMATE);
      const roommate = await addTestActor(db, "Teman Uji", ["student"], budi);
      expect(await readStandIns(db, roommate, MOMENT)).toHaveLength(1);
      expect(await standInGuard(db, roommate, TODAY, MOMENT)).toEqual(DONE);
      expect((await readGuard(db, TODAY))?.id).toBe(budi);
      const [replaced] = await db
        .select()
        .from(dormGuards)
        .where(eq(dormGuards.studentId, ani));
      expect(replaced?.removedBy).toBe(roommate.id);
      // Not for a date after tomorrow.
      const later = { day: "8814-10-14", studentId: ani };
      await appointGuard(db, manager, later, MOMENT);
      expect(await standInGuard(db, roommate, later.day, MOMENT)).toEqual(
        NOT_ROOMMATE,
      );
    });
  });
});

describe("picking tomorrow's Jaga", () => {
  it("is for the Jaga of today from 21.00, while none is appointed", async () => {
    await inTestDatabase(async (db) => {
      const { ani, budi, manager } = await addRecords(db);
      await appointGuard(db, manager, { day: TODAY, studentId: ani }, MOMENT);
      const guard = await addTestActor(db, "Jaga Uji", ["student"], ani);
      const other = await addTestActor(db, "Lain Uji", ["student"], budi);
      // 20:59 and 21:00 on campus.
      const early = new Date("8814-10-12T13:59:00Z");
      const nine = new Date("8814-10-12T14:00:00Z");
      expect(await pickTomorrowGuard(db, guard, budi, early)).toEqual(
        TOO_EARLY,
      );
      expect(await pickTomorrowGuard(db, other, budi, nine)).toEqual(
        NOT_GUARD_TODAY,
      );
      expect(await pickTomorrowGuard(db, guard, budi, nine)).toEqual(DONE);
      expect(await pickTomorrowGuard(db, guard, ani, nine)).toEqual(
        ALREADY_APPOINTED,
      );
      expect((await readGuard(db, "8814-10-13"))?.id).toBe(budi);
    });
  });
});
