// Sample NIMs of this file: 9990097000 to 9990097099.
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import type { RoleId } from "@/auth/role-ids";
import { endCompanionDuty } from "@/db/companion-duty";
import type { Database } from "@/db/connect";
import {
  dormCompanions,
  dormKapingDayTeams,
  dormKapingMemberships,
} from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import { isActiveKaping } from "./kaping-duty";
import {
  KAPING_DAY_BAD,
  KAPING_DAY_CHANGED,
  KAPING_NOT_ALLOWED,
  KAPING_NOT_UNDERSTOOD,
  KAPING_NOTHING_CHANGED,
  KAPING_TEAMS_CHANGED,
} from "./kaping-messages";
import { kapingDay, ownDays } from "./kaping-schedule";
import {
  readDayTeams,
  readKapingMembers,
  saveKapingTeams,
  setDayTeam,
} from "./kaping-store";
import { readInChargeToday } from "./kaping-today";
import { addTestActor, addTestCompanion } from "./test-records";

const inTestDatabase = withTestDatabase();

/** A Senin, so the team of the pattern is Tim A. */
const TODAY = "2027-03-01";
const WEDNESDAY = "2027-03-03";

async function addKaping(
  db: Database,
  program: number,
  [nim, name]: [nim: string, name: string],
) {
  const id = await addTestStudent(db, program, { nim, name });
  await addTestCompanion(db, id);
  return id;
}

async function setUp(db: Database) {
  const sisfo = await addTestActor(db, "Sisfo Uji", ["bam_kabid_sisfo"]);
  const program = await addTestProgram(db, "Prodi Uji Kaping");
  const ani = await addKaping(db, program, ["9990097001", "Ani Uji Kaping"]);
  const budi = await addKaping(db, program, ["9990097002", "Budi Uji Kaping"]);
  return { sisfo, ani, budi };
}

const row = (
  studentId: string,
  seen: string,
  group: string,
  weekdays: string[] = [],
  move = false,
) => ({ studentId, seen, group, weekdays, move });

/** What is in force for a student, as day and team. */
async function plan(db: Database, studentId: string) {
  const members = await readKapingMembers(db);
  const found = members.find((member) => member.studentId === studentId);
  return found?.memberships.map(({ startsOn, group }) => [startsOn, group]);
}

describe("saveKapingTeams", () => {
  it("sets the changed rows from the day on and keeps the days before", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, ani, budi } = await setUp(db);

      const first = await saveKapingTeams(
        db,
        sisfo,
        {
          startsOn: TODAY,
          rows: [row(ani, "", "a"), row(budi, "", "ki", ["3"])],
        },
        TODAY,
      );
      const second = await saveKapingTeams(
        db,
        sisfo,
        {
          startsOn: WEDNESDAY,
          rows: [
            row(ani, `${TODAY} a`, "c"),
            row(budi, `${TODAY} ki:3`, "ki", ["3"]),
          ],
        },
        TODAY,
      );

      expect(first).toEqual({ ok: true, value: { count: 2, startsOn: TODAY } });
      expect(second).toEqual({
        ok: true,
        value: { count: 1, startsOn: WEDNESDAY },
      });
      expect(await plan(db, ani)).toEqual([
        [TODAY, "a"],
        [WEDNESDAY, "c"],
      ]);
      const members = (await readKapingMembers(db)).filter(({ studentId }) =>
        [ani, budi].includes(studentId),
      );
      const names = (day: string) =>
        kapingDay(day, members, new Map()).inCharge.map(({ name }) => name);
      expect(names(TODAY)).toEqual(["Ani Uji Kaping"]);
      expect(names(WEDNESDAY)).toEqual(["Ani Uji Kaping", "Budi Uji Kaping"]);
    });
  });

  it("replaces what was planned later, and keeps it with who did it", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, ani } = await setUp(db);
      const save = (startsOn: string, seen: string, group: string) =>
        saveKapingTeams(
          db,
          sisfo,
          { startsOn, rows: [row(ani, seen, group)] },
          TODAY,
        );
      await save(TODAY, "", "a");
      await save("2027-03-20", `${TODAY} a`, "b");

      await save("2027-03-10", "2027-03-20 b", "a");

      expect(await plan(db, ani)).toEqual([[TODAY, "a"]]);
      const kept = await db
        .select()
        .from(dormKapingMemberships)
        .where(eq(dormKapingMemberships.studentId, ani));
      const replaced = kept.filter(({ replacedAt }) => replacedAt !== null);
      expect(replaced.map(({ replacedBy }) => replacedBy)).toEqual([sisfo.id]);
    });
  });

  it("moves a team yet to start to an earlier or a later day when asked to", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, ani } = await setUp(db);
      const save = (startsOn: string, sent: ReturnType<typeof row>) =>
        saveKapingTeams(db, sisfo, { startsOn, rows: [sent] }, TODAY);
      await save(TODAY, row(ani, "", "a"));
      await save("2027-03-20", row(ani, `${TODAY} a`, "b"));
      const moved = (seen: string) => row(ani, `${seen} b`, "b", [], true);

      expect(await save("2027-03-10", row(ani, "2027-03-20 b", "b"))).toBe(
        KAPING_NOTHING_CHANGED,
      );
      await save("2027-03-10", moved("2027-03-20"));
      expect(await plan(db, ani)).toEqual([
        [TODAY, "a"],
        ["2027-03-10", "b"],
      ]);
      expect(await save("2027-03-25", moved("2027-03-20"))).toBe(
        KAPING_TEAMS_CHANGED,
      );
      await save("2027-03-25", moved("2027-03-10"));
      expect(await plan(db, ani)).toEqual([
        [TODAY, "a"],
        ["2027-03-25", "b"],
      ]);
    });
  });

  it("keeps nothing when one row changed since, or is no active Kaping", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, ani, budi } = await setUp(db);
      const save = (rows: ReturnType<typeof row>[]) =>
        saveKapingTeams(db, sisfo, { startsOn: TODAY, rows }, TODAY);
      await save([row(ani, "", "a")]);

      expect(await save([row(ani, "", "b"), row(budi, "", "b")])).toBe(
        KAPING_TEAMS_CHANGED,
      );
      await endCompanionDuty(db, budi);
      expect(
        await save([row(ani, `${TODAY} a`, "b"), row(budi, "", "b")]),
      ).toBe(KAPING_TEAMS_CHANGED);
      expect(await save([row(ani, `${TODAY} a`, "a")])).toBe(
        KAPING_NOTHING_CHANGED,
      );
      expect(await save([row("x", "", "a")])).toBe(KAPING_NOT_UNDERSTOOD);
      expect(await plan(db, ani)).toEqual([[TODAY, "a"]]);
    });
  });

  it.each(["bam_compliance", "dorm_manager", "student"] as RoleId[])(
    "refuses %s",
    async (role) => {
      await inTestDatabase(async (db) => {
        const actor = await addTestActor(db, "Bukan Sisfo", [role]);
        const sent = { startsOn: TODAY, rows: [] };
        const day = { day: TODAY, seen: "a", team: "b" };

        expect(await saveKapingTeams(db, actor, sent, TODAY)).toBe(
          KAPING_NOT_ALLOWED,
        );
        expect(await setDayTeam(db, actor, day, TODAY)).toBe(
          KAPING_NOT_ALLOWED,
        );
      });
    },
  );
});

describe("setDayTeam", () => {
  it("gives a day another team, and puts it back with the row kept", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo } = await setUp(db);
      const set = (seen: string, team: string, day = TODAY) =>
        setDayTeam(db, sisfo, { day, seen, team }, TODAY);

      expect((await set("a", "c")).ok).toBe(true);
      expect((await readDayTeams(db, TODAY, TODAY)).get(TODAY)).toBe("c");
      expect(await set("a", "d")).toBe(KAPING_DAY_CHANGED);
      expect((await set("c", "a")).ok).toBe(true);
      expect((await readDayTeams(db, TODAY, TODAY)).size).toBe(0);
      const kept = await db
        .select()
        .from(dormKapingDayTeams)
        .where(eq(dormKapingDayTeams.day, TODAY));
      expect(kept.map(({ removedBy }) => removedBy)).toEqual([sisfo.id]);
      expect(await set("e", "a", "2027-02-26")).toBe(KAPING_DAY_BAD);
      expect(await set("a", "ki")).toBe(KAPING_NOT_UNDERSTOOD);
    });
  });
});

describe("a Kaping whose duty ends", () => {
  it("stays in charge today, and is out of the schedule from tomorrow", async () => {
    await inTestDatabase(async (db) => {
      const { sisfo, ani } = await setUp(db);
      const today = campusDay();
      const save = (startsOn: string, seen: string, group: string) =>
        saveKapingTeams(db, sisfo, {
          startsOn,
          rows: [row(ani, seen, group, ["0", "1", "2", "3", "4", "5", "6"])],
        });
      await save(today, "", "ki");
      await save(daysAfter(today, 9), `${today} ki:0,1,2,3,4,5,6`, "b");
      expect(await isActiveKaping(db, ani)).toBe(true);
      expect(await readInChargeToday(db, "cipta_bakti")).toContain(
        "Ani Uji Kaping",
      );
      expect(await readInChargeToday(db, "dana_rakca")).not.toContain(
        "Ani Uji Kaping",
      );
      expect(await readInChargeToday(db, null)).toEqual([]);

      await endCompanionDuty(db, ani);

      expect(await isActiveKaping(db, ani)).toBe(false);
      expect(await plan(db, ani)).toEqual([
        [today, "ki"],
        [daysAfter(today, 1), null],
      ]);
      const member = (await readKapingMembers(db)).find(
        ({ studentId }) => studentId === ani,
      );
      if (!member) throw new Error("The Kaping is gone.");
      expect(ownDays(member, today, new Map())).toEqual([today]);

      // Started again, they have no team from tomorrow on until one is set.
      await db
        .update(dormCompanions)
        .set({ isActive: true })
        .where(eq(dormCompanions.studentId, ani));
      const tomorrow = daysAfter(today, 1);
      const again = await save(tomorrow, `${tomorrow} `, "c");
      expect(again.ok).toBe(true);
      expect((await plan(db, ani))?.at(-1)).toEqual([tomorrow, "c"]);
    });
  });
});
