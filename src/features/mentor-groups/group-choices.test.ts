import { describe, expect, it } from "vitest";
import type { RowLimit } from "@/auth/access";
import { withTestDatabase } from "@/db/test-database";
import { listGroupChoices } from "./group-choices";
import {
  addTestEndedGroup,
  addTestGroup,
  addTestProgram,
} from "./test-records";

const inTestDatabase = withTestDatabase();

function onlyPrograms(studyProgramIds: number[]): RowLimit {
  return { kind: "some", studyProgramIds, menteesOf: [], studentIds: [] };
}

describe("listGroupChoices", () => {
  it("offers the program studi by name and the Tahapan in order, each once", async () => {
    await inTestDatabase(async (db) => {
      const later = await addTestProgram(db, "UJIPILIH B");
      const first = await addTestProgram(db, "UJIPILIH A");
      await addTestGroup(db, later, { stage: 3 });
      await addTestGroup(db, later, { stage: 2 });
      await addTestGroup(db, first, { stage: 2 });
      await addTestGroup(db, first, { stage: 2, number: 2 });

      const choices = await listGroupChoices(db, onlyPrograms([later, first]));

      expect(choices).toEqual({
        programs: [
          { id: first, name: "UJIPILIH A" },
          { id: later, name: "UJIPILIH B" },
        ],
        stages: [2, 3],
      });
    });
  });

  it("offers a head of a study program what their own groups hold", async () => {
    await inTestDatabase(async (db) => {
      const own = await addTestProgram(db, "UJIPILIH A");
      const other = await addTestProgram(db, "UJIPILIH B");
      await addTestGroup(db, own, { stage: 2 });
      await addTestGroup(db, other, { stage: 3 });

      const choices = await listGroupChoices(db, onlyPrograms([own]));

      expect(choices).toEqual({
        programs: [{ id: own, name: "UJIPILIH A" }],
        stages: [2],
      });
    });
  });

  it("offers nothing that only an ended group holds", async () => {
    await inTestDatabase(async (db) => {
      const live = await addTestProgram(db, "UJIPILIH A");
      const ended = await addTestProgram(db, "UJIPILIH B");
      await addTestGroup(db, live, { stage: 2 });
      await addTestEndedGroup(db, ended, { stage: 3 });

      const choices = await listGroupChoices(db, onlyPrograms([live, ended]));

      expect(choices).toEqual({
        programs: [{ id: live, name: "UJIPILIH A" }],
        stages: [2],
      });
    });
  });

  it("offers nothing to an account with no study program", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJIPILIH A");
      await addTestGroup(db, program);

      const choices = await listGroupChoices(db, onlyPrograms([]));

      expect(choices).toEqual({ programs: [], stages: [] });
    });
  });
});
