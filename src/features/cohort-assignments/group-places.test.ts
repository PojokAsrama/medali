import { describe, expect, it } from "vitest";
import { groupPlaces, nextNumber } from "./group-places";

const PAJAK = {
  studyProgramId: 1,
  programName: "D3 Pajak",
  programCode: "D3PJK",
  cohortYear: 2026,
} as const;

const GROUPS = [
  { ...PAJAK, entryPath: "regular", number: 1 },
  { ...PAJAK, entryPath: "regular", number: 2 },
  { ...PAJAK, entryPath: "transfer", number: 1 },
] as const;

describe("nextNumber", () => {
  it("is one after the highest number of the same program studi and jalur", () => {
    const place = { studyProgramId: 1, entryPath: "regular" } as const;
    expect(nextNumber(place, [...GROUPS])).toBe(3);
  });

  it("counts the groups in force as well", () => {
    const place = { studyProgramId: 1, entryPath: "transfer" } as const;
    const live = { ...place, number: 4 };
    expect(nextNumber(place, [...GROUPS, live])).toBe(5);
  });

  it("is 1 where no group holds the place", () => {
    const place = { studyProgramId: 9, entryPath: "regular" } as const;
    expect(nextNumber(place, [...GROUPS])).toBe(1);
  });
});

describe("groupPlaces", () => {
  it("gives each program studi and jalur of the draft once, with the code its next group gets", () => {
    expect(groupPlaces([...GROUPS], [])).toEqual([
      {
        studyProgramId: 1,
        entryPath: "regular",
        label: "D3 Pajak",
        nextName: "KP 26-D3PJK-03",
      },
      {
        studyProgramId: 1,
        entryPath: "transfer",
        label: "D3 Pajak (alih program)",
        nextName: "KP 26-D3PJK-AJ-02",
      },
    ]);
  });
});
