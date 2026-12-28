import { describe, expect, it } from "vitest";
import { groupPlaces, nextNumber } from "./group-places";

const PAJAK = {
  studyProgramId: 1,
  programName: "D3 Pajak",
  programCode: "D3PJK",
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
  it("gives each program studi and jalur of the draft once, with the code its next group of the Tahapan gets", () => {
    expect(groupPlaces(2, [...GROUPS], [])).toEqual([
      {
        studyProgramId: 1,
        entryPath: "regular",
        label: "D3 Pajak",
        nextName: "KP T2-D3PJK-03",
      },
      {
        studyProgramId: 1,
        entryPath: "transfer",
        label: "D3 Pajak (alih program)",
        nextName: "KP T2-D3PJK-AJ-02",
      },
    ]);
  });

  it("adds after them each place of a waiting student the draft does not hold, once", () => {
    const waiting = { ...PAJAK, studyProgramId: 2, programCode: "D3AKT" };
    const placed = { ...waiting, entryPath: "regular" } as const;
    const live = { ...placed, number: 3 };

    const places = groupPlaces(1, [...GROUPS], [live], [placed, placed]);

    expect(places.map((place) => place.nextName)).toEqual([
      "KP T1-D3PJK-03",
      "KP T1-D3PJK-AJ-02",
      "KP T1-D3AKT-04",
    ]);
  });

  it("adds no place for a waiting student whose place the draft holds", () => {
    const waiting = { ...PAJAK, entryPath: "transfer" } as const;

    expect(groupPlaces(1, [...GROUPS], [], [waiting])).toHaveLength(2);
  });
});
