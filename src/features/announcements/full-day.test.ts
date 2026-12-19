import { describe, expect, it } from "vitest";
import { firstDayTooFull, type StudentGroup } from "./full-day";

const WEEK = { startsOn: "2026-12-07", endsOn: "2026-12-13" };
const ALL = { ...WEEK, cohortYears: [], studyProgramIds: [] };
const TAX = 1;
const ASSETS = 2;

function group(cohortYear: number, studyProgramId: number): StudentGroup {
  return { cohortYear, studyProgramId, programName: `Prodi ${studyProgramId}` };
}

const GROUPS = [group(2024, TAX), group(2025, TAX), group(2024, ASSETS)];

function times<T>(count: number, one: T): T[] {
  return Array.from({ length: count }, () => one);
}

describe("firstDayTooFull", () => {
  const forTax = { ...ALL, studyProgramIds: [TAX] };
  const forAssets = { ...ALL, studyProgramIds: [ASSETS] };
  const for2025 = { ...ALL, cohortYears: [2025] };

  it("leaves room for another prodi next to five of one prodi", () => {
    const five = times(5, forTax);

    expect(firstDayTooFull(forAssets, five, GROUPS)).toBeNull();
    expect(firstDayTooFull(forTax, five, GROUPS)?.day).toBe("2026-12-07");
  });

  it("refuses a poster for all when one prodi has five, and names that prodi", () => {
    const full = firstDayTooFull(ALL, times(5, forAssets), GROUPS);

    expect(full).toEqual({
      day: "2026-12-07",
      group: group(2024, ASSETS),
      isFullForAll: false,
    });
  });

  it("says so when every student it is for has five", () => {
    expect(firstDayTooFull(ALL, times(5, ALL), GROUPS)?.isFullForAll).toBe(
      true,
    );
    expect(firstDayTooFull(forTax, times(5, forTax), GROUPS)).toMatchObject({
      isFullForAll: true,
    });
  });

  it("counts posters for an angkatan and for a prodi together where one student sees both", () => {
    const others = [...times(3, forTax), ...times(2, for2025)];

    expect(firstDayTooFull(ALL, others, GROUPS)?.group).toEqual(
      group(2025, TAX),
    );
    expect(firstDayTooFull(forAssets, others, GROUPS)).toBeNull();
  });

  it("has room where no student would see a sixth", () => {
    const others = [...times(3, forAssets), ...times(2, for2025)];

    expect(firstDayTooFull(ALL, others, GROUPS)).toBeNull();
  });

  it("names the earliest full day of all the students", () => {
    const late = { ...forAssets, startsOn: "2026-12-12" };
    const early = { ...forTax, startsOn: "2026-12-09" };

    expect(
      firstDayTooFull(ALL, [...times(5, late), ...times(5, early)], GROUPS),
    ).toMatchObject({ day: "2026-12-09" });
  });
});
