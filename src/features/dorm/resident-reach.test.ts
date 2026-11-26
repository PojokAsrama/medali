// Sample NIMs of this file: 9990080100 to 9990080199.
import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { addTestProgram, addTestStudent } from "@/dorms/test-records";
import type { Resident } from "./activity-audience";
import { readVersions } from "./activity-reads";
import { readResident, takenPartIn } from "./resident-reach";
import { addTestActivity } from "./test-activities";
import { addTestActor } from "./test-records";

const inTestDatabase = withTestDatabase();

const ONCE = { pattern: "once", startsOn: "2026-10-14", endsOn: "2026-10-14" };

describe("takenPartIn", () => {
  it("picks the activities of the resident's dorm, religion and study program, those of all of them among them", async () => {
    await inTestDatabase(async (db) => {
      const by = (await addTestActor(db, "Pengelola Uji Jangkauan", [])).id;
      const add = (name: string, more: object) =>
        addTestActivity(db, by, { versions: [{ name, ...more }] });
      await add("Untuk semua uji", {});
      await add("Untuk muslim uji", { religions: ["islam"] });
      await add("Untuk hindu uji", { religions: ["hindu"] });
      await add("Untuk prodi 4 uji", { studyProgramIds: [4, 9] });
      await add("Untuk prodi 5 uji", { studyProgramIds: [5] });
      await add("Untuk putri uji", { audience: "women" });
      await add("Untuk dua asrama uji", {
        audience: "dana_rakca_and_cipta_bakti",
      });
      await add("Sholat komandan uji", {
        ...ONCE,
        religions: ["islam"],
        byFloorCommanders: true,
      });
      const resident: Resident = {
        dorm: "dana_rakca",
        religion: "islam",
        studyProgramId: 4,
      };
      const names = async (who: Resident) =>
        (await readVersions(db, takenPartIn(who)))
          .map((row) => row.name)
          .sort();

      expect(await names(resident)).toEqual([
        "Sholat komandan uji",
        "Untuk dua asrama uji",
        "Untuk muslim uji",
        "Untuk prodi 4 uji",
        "Untuk semua uji",
      ]);
      expect(
        await names({ ...resident, religion: null, studyProgramId: 5 }),
      ).toEqual([
        "Untuk dua asrama uji",
        "Untuk prodi 5 uji",
        "Untuk semua uji",
      ]);
      expect(await names({ ...resident, dorm: "wismantara_putri" })).toEqual([
        "Untuk muslim uji",
        "Untuk prodi 4 uji",
        "Untuk putri uji",
        "Untuk semua uji",
      ]);
    });
  });
});

describe("readResident", () => {
  it("gives the dorm with the student's Agama and study program", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "Prodi Uji Jangkauan");
      const id = await addTestStudent(db, program, {
        nim: "9990080101",
        name: "Penghuni Uji Jangkauan",
        religion: "buddhist",
      });

      expect(await readResident(db, id, "cipta_bakti")).toEqual({
        dorm: "cipta_bakti",
        religion: "buddhist",
        studyProgramId: program,
      });
    });
  });
});
