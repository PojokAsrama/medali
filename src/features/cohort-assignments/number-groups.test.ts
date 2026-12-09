import { describe, expect, it } from "vitest";
import { withTestDatabase } from "@/db/test-database";
import { numberAfterLive, readHighestNumbers } from "./number-groups";
import type { GroupToSave } from "./replace-draft";
import { addTestLiveGroup, addTestProgram } from "./test-records";

const inTestDatabase = withTestDatabase();

function formed(more: Partial<GroupToSave>): GroupToSave {
  return {
    studyProgramId: 1,
    cohortYear: 2041,
    entryPath: "regular",
    number: 1,
    name: null,
    studentIds: [],
    ...more,
  };
}

describe("numberAfterLive", () => {
  it("keeps the numbers from 1 when no group is in force", () => {
    const groups = [formed({ number: 1 }), formed({ number: 2 })];

    const numbered = numberAfterLive(groups, []);

    expect(numbered.map((group) => group.number)).toEqual([1, 2]);
  });

  it("goes on after the highest number of the same program, angkatan and jalur", () => {
    const live = [
      {
        studyProgramId: 1,
        cohortYear: 2041,
        entryPath: "regular",
        highest: 3,
      } as const,
    ];
    const groups = [
      formed({ number: 1 }),
      formed({ number: 2 }),
      formed({ number: 1, entryPath: "transfer" }),
      formed({ number: 1, studyProgramId: 2 }),
      formed({ number: 1, cohortYear: 2040 }),
    ];

    const numbered = numberAfterLive(groups, live);

    expect(numbered.map((group) => group.number)).toEqual([4, 5, 1, 1, 1]);
  });
});

describe("readHighestNumbers", () => {
  it("gives the highest number of each program, angkatan and jalur of the angkatan asked for, without ended groups", async () => {
    await inTestDatabase(async (db) => {
      const program = await addTestProgram(db, "UJINOMOR");
      await addTestLiveGroup(db, program, { cohortYear: 2041, number: 1 });
      await addTestLiveGroup(db, program, { cohortYear: 2041, number: 2 });
      await addTestLiveGroup(db, program, { cohortYear: 2042, number: 7 });
      await addTestLiveGroup(db, program, { cohortYear: 2040, number: 5 });
      await addTestLiveGroup(db, program, {
        cohortYear: 2041,
        number: 9,
        isEnded: true,
      });

      const highest = await readHighestNumbers(db, [2041, 2042]);

      expect(highest).toHaveLength(2);
      expect(highest).toEqual(
        expect.arrayContaining([
          {
            studyProgramId: program,
            cohortYear: 2041,
            entryPath: "regular",
            highest: 2,
          },
          {
            studyProgramId: program,
            cohortYear: 2042,
            entryPath: "regular",
            highest: 7,
          },
        ]),
      );
    });
  });
});
