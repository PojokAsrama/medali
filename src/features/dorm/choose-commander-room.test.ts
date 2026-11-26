// Sample Tahun akademik of this file: 7498 to 7498.
// Sample NIMs of this file: 9990070000 to 9990070099.
import { describe, expect, it } from "vitest";
import { daysAfter } from "@/academic-periods/days-after";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import {
  academicPeriods,
  dormFloorCommanderChoices,
  dormRoomPlaces,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import {
  addTestProgram,
  addTestRoom,
  addTestStudent,
} from "@/dorms/test-records";
import { chooseCommanderRoom } from "./choose-commander-room";
import {
  NOT_A_FLOOR_ROOM,
  NOT_COMMANDER_CHANGER,
  PAST_DAY,
} from "./commander-messages";
import { readFloorCommander } from "./commander-rooms";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

/* Angkatan 7498 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7498 = {
  startYear: 7498,
  term: "odd",
  startsOn: "7498-08-01",
  endsOn: "7499-01-31",
} as const;
const TODAY = "7498-10-12";
// 10:00 on campus on 12 October 7498.
const MOMENT = new Date("7498-10-12T03:00:00Z");
const FLOOR = { dorm: "dana_rakca", floor: 5 } as const;

/** Residents of Dana Rakca in 571 and 572, and an empty 573. */
async function addFloor(db: Database): Promise<void> {
  await db.insert(academicPeriods).values(ODD_7498);
  const program = await addTestProgram(db, "Prodi Uji Ganti Komandan");
  await addTestRoom(db, { dorm: "dana_rakca", floor: 5, number: "573" });
  for (const [place, number] of ["571", "572"].entries()) {
    const nim = `999007000${place + 1}`;
    const studentId = await addTestStudent(db, program, {
      nim,
      name: `Penghuni Uji ${nim}`,
      sex: "male",
      cohortYear: 7498,
    });
    const roomId = await addTestRoom(db, {
      dorm: "dana_rakca",
      floor: 5,
      number,
    });
    await db.insert(dormRoomPlaces).values({ studentId, roomId });
  }
}

function choice(room: string, day = TODAY) {
  return { floor: FLOOR, day, room };
}

describe("chooseCommanderRoom", () => {
  it.each(["bam_kabid_sisfo", "dorm_manager"] as const)(
    "lets %s make a room the commander room from today on, kept with who chose it, and the rotation goes on from it",
    async (role) => {
      await inTestDatabase(async (db) => {
        await addFloor(db);
        const actor = await addTestActor(db, "Pemilih Uji", [role]);
        const tomorrow = daysAfter(TODAY, 1);

        for (const day of [TODAY, tomorrow]) {
          expect(
            await chooseCommanderRoom(db, actor, choice("571", day), MOMENT),
          ).toEqual({ ok: true, value: null });
        }

        expect((await readFloorCommander(db, FLOOR, tomorrow)).room).toBe(
          "571",
        );
        expect(
          (await readFloorCommander(db, FLOOR, daysAfter(TODAY, 2))).room,
        ).toBe("572");
        const kept = await db.select().from(dormFloorCommanderChoices);
        expect(kept).toHaveLength(2);
        expect(kept[0]).toMatchObject({
          ...FLOOR,
          room: "571",
          chosenBy: actor.id,
        });
        expect(kept[0]?.chosenAt).toBeInstanceOf(Date);
      });
    },
  );

  it("keeps a second choice for the same floor and date beside the first, and the later one counts", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db);
      const actor = await addTestActor(db, "Pemilih Uji", ["dorm_manager"]);

      await chooseCommanderRoom(db, actor, choice("571"), MOMENT);
      await chooseCommanderRoom(db, actor, choice("572"), MOMENT);

      expect((await readFloorCommander(db, FLOOR, TODAY)).room).toBe("572");
      expect(await db.select().from(dormFloorCommanderChoices)).toHaveLength(2);
    });
  });

  it.each([
    "bam_bphk",
    "bam_health",
    "head_of_unit",
    "student",
  ] satisfies RoleId[])("refuses a hand-made change by %s", async (role) => {
    await inTestDatabase(async (db) => {
      await addFloor(db);
      const actor = await addTestActor(db, "Bukan Pemilih", [role]);

      expect(
        await chooseCommanderRoom(db, actor, choice("571"), MOMENT),
      ).toEqual(NOT_COMMANDER_CHANGER);
      expect(await db.select().from(dormFloorCommanderChoices)).toEqual([]);
    });
  });

  it("refuses a date before today, an empty room, and a room of another floor", async () => {
    await inTestDatabase(async (db) => {
      await addFloor(db);
      const actor = await addTestActor(db, "Pemilih Uji", ["dorm_manager"]);
      const yesterday = daysAfter(TODAY, -1);

      expect(
        await chooseCommanderRoom(db, actor, choice("571", yesterday), MOMENT),
      ).toEqual(PAST_DAY);
      expect(
        await chooseCommanderRoom(db, actor, choice("573"), MOMENT),
      ).toEqual(NOT_A_FLOOR_ROOM);
      expect(
        await chooseCommanderRoom(
          db,
          actor,
          { ...choice("571"), floor: { dorm: "dana_rakca", floor: 6 } },
          MOMENT,
        ),
      ).toEqual(NOT_A_FLOOR_ROOM);
      expect(await db.select().from(dormFloorCommanderChoices)).toEqual([]);
    });
  });
});
