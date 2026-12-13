// Sample Tahun akademik of this file: 7520 to 7520.
// Sample NIMs of this file: 9990080000 to 9990080099.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { academicPeriods, type students } from "@/db/schema";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import type { Religion } from "@/religions";
import type { Reach } from "./activity-ids";
import { readParticipants } from "./count-participants";

const inTestDatabase = withTestDatabase();

/* Angkatan 7520 is in semester 1 in this period, so it lives in the dorm. */
const ODD_7520 = {
  startYear: 7520,
  term: "odd",
  startsOn: "7520-08-01",
  endsOn: "7521-01-31",
} as const;
const DAY = "7520-10-12";

const EVERY: Reach = {
  audience: "all",
  religions: [],
  studyProgramIds: [],
  byFloorCommanders: false,
};

interface Programs {
  own: number;
  other: number;
}

/**
 * Women of Cipta Bakti and men of Dana Rakca, of two study programs and
 * of several religions, one of them with no religion recorded.
 */
async function addResidents(db: Database): Promise<Programs> {
  await db.insert(academicPeriods).values(ODD_7520);
  const own = await addTestProgram(db, "Prodi Uji Peserta Hitung");
  const other = await addTestProgram(db, "Prodi Uji Peserta Lain");
  const added: [number, string, Partial<typeof students.$inferInsert>][] = [
    [own, "9990080001", { religion: "islam" }],
    [own, "9990080002", { religion: "islam", sex: "male" }],
    [other, "9990080003", { religion: "islam" }],
    [own, "9990080004", { religion: "hindu" }],
    [other, "9990080005", { religion: "catholic", sex: "male" }],
    [own, "9990080006", { religion: null }],
  ];
  for (const [program, nim, more] of added) {
    await addTestStudent(db, program, {
      nim,
      name: `Peserta Uji ${nim}`,
      cohortYear: 7520,
      ...more,
    });
  }
  return { own, other };
}

async function nimsOf(db: Database, reach: Reach): Promise<string[]> {
  const participants = await readParticipants(db, reach, DAY);
  return participants.map((participant) => participant.nim).sort();
}

describe("readParticipants", () => {
  it("gives every resident of the dorms for Semua agama and Semua prodi, one with no religion recorded among them", async () => {
    await inTestDatabase(async (db) => {
      await addResidents(db);

      expect(await nimsOf(db, EVERY)).toHaveLength(6);
      expect(await nimsOf(db, { ...EVERY, audience: "dana_rakca" })).toEqual([
        "9990080002",
        "9990080005",
      ]);
    });
  });

  it("gives only the residents of its religions and study programs, and never one with no religion recorded", async () => {
    await inTestDatabase(async (db) => {
      const { own, other } = await addResidents(db);

      expect(
        await nimsOf(db, { ...EVERY, religions: ["islam", "catholic"] }),
      ).toEqual(["9990080001", "9990080002", "9990080003", "9990080005"]);
      expect(await nimsOf(db, { ...EVERY, studyProgramIds: [other] })).toEqual([
        "9990080003",
        "9990080005",
      ]);
      expect(
        await nimsOf(db, {
          ...EVERY,
          audience: "cipta_bakti",
          religions: ["islam"],
          studyProgramIds: [own],
        }),
      ).toEqual(["9990080001"]);
    });
  });

  it("gives an account kept to some religions only their residents, also for Semua agama, and nobody for none", async () => {
    await inTestDatabase(async (db) => {
      await addResidents(db);
      const nims = async (religions: Religion[], reach = EVERY) => {
        const some = await readParticipants(db, reach, DAY, religions);
        return some.map((participant) => participant.nim).sort();
      };
      const forMuslims: Reach = { ...EVERY, religions: ["islam"] };

      expect(await nims(["hindu", "catholic"])).toEqual([
        "9990080004",
        "9990080005",
      ]);
      expect(await nims(["hindu", "catholic"], forMuslims)).toEqual([]);
      expect(await nims([])).toEqual([]);
    });
  });

  it("gives an activity the floor commanders fill the residents of Dana Rakca and Cipta Bakti of its religions, whatever its Peserta says", async () => {
    await inTestDatabase(async (db) => {
      await addResidents(db);

      expect(
        await nimsOf(db, {
          ...EVERY,
          audience: "wismantara_putra",
          religions: ["islam"],
          byFloorCommanders: true,
        }),
      ).toEqual(["9990080001", "9990080002", "9990080003"]);
      expect(
        await nimsOf(db, { ...EVERY, byFloorCommanders: true }),
      ).toHaveLength(6);
      expect(
        await nimsOf(db, {
          ...EVERY,
          religions: ["hindu", "catholic"],
          byFloorCommanders: true,
        }),
      ).toEqual(["9990080004", "9990080005"]);
    });
  });
});
