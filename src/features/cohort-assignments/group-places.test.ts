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
  it("is one after the highest number of the same program studi, angkatan and jalur", () => {
    const place = {
      studyProgramId: 1,
      cohortYear: 2026,
      entryPath: "regular",
    } as const;
    expect(nextNumber(place, [...GROUPS])).toBe(3);
  });

  it("counts the groups in force as well", () => {
    const place = {
      studyProgramId: 1,
      cohortYear: 2026,
      entryPath: "transfer",
    } as const;
    const live = { ...place, number: 4 };
    expect(nextNumber(place, [...GROUPS, live])).toBe(5);
  });

  it("is 1 where no group holds the place", () => {
    const place = {
      studyProgramId: 9,
      cohortYear: 2026,
      entryPath: "regular",
    } as const;
    expect(nextNumber(place, [...GROUPS])).toBe(1);
  });

  it("is 1 for a place of another angkatan", () => {
    const place = {
      studyProgramId: 1,
      cohortYear: 2025,
      entryPath: "regular",
    } as const;
    expect(nextNumber(place, [...GROUPS])).toBe(1);
  });
});

describe("groupPlaces", () => {
  it("gives each program studi, angkatan and jalur of the draft once, with the code its next group gets", () => {
    const older = {
      ...PAJAK,
      cohortYear: 2025,
      entryPath: "regular",
      number: 1,
    } as const;

    expect(groupPlaces([...GROUPS, older], [])).toEqual([
      {
        studyProgramId: 1,
        cohortYear: 2026,
        entryPath: "regular",
        label: "D3 Pajak · angkatan 2026",
        nextName: "KP 26-D3PJK-03",
      },
      {
        studyProgramId: 1,
        cohortYear: 2026,
        entryPath: "transfer",
        label: "D3 Pajak (alih program) · angkatan 2026",
        nextName: "KP 26-D3PJK-AJ-02",
      },
      {
        studyProgramId: 1,
        cohortYear: 2025,
        entryPath: "regular",
        label: "D3 Pajak · angkatan 2025",
        nextName: "KP 25-D3PJK-02",
      },
    ]);
  });

  it("adds after them each place of a waiting student the draft does not hold, once", () => {
    const waiting = {
      ...PAJAK,
      cohortYear: 2025,
      entryPath: "regular",
    } as const;
    const live = { ...waiting, number: 3 };

    const places = groupPlaces([...GROUPS], [live], [waiting, waiting]);

    expect(places.map((place) => place.nextName)).toEqual([
      "KP 26-D3PJK-03",
      "KP 26-D3PJK-AJ-02",
      "KP 25-D3PJK-04",
    ]);
    expect(places[2]?.label).toBe("D3 Pajak · angkatan 2025");
  });

  it("adds no place for a waiting student whose place the draft holds", () => {
    const waiting = { ...PAJAK, entryPath: "transfer" } as const;

    expect(groupPlaces([...GROUPS], [], [waiting])).toHaveLength(2);
  });
});
