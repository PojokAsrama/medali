import { describe, expect, it } from "vitest";
import { firstFullDay, type PosterDays, posterStatus } from "./poster-days";

const WEEK: PosterDays = { startsOn: "2026-12-07", endsOn: "2026-12-13" };

function times(count: number, days: PosterDays): PosterDays[] {
  return Array.from({ length: count }, () => days);
}

describe("posterStatus", () => {
  it.each([
    ["2026-12-06", "upcoming"],
    ["2026-12-07", "running"],
    ["2026-12-13", "running"],
    ["2026-12-14", "over"],
  ] as const)("on %s is %s", (today, status) => {
    expect(posterStatus(WEEK, today)).toBe(status);
  });
});

describe("firstFullDay", () => {
  it("has room for a fifth poster, and none for a sixth", () => {
    expect(firstFullDay(WEEK, times(4, WEEK))).toBeNull();
    expect(firstFullDay(WEEK, times(5, WEEK))).toBe("2026-12-07");
  });

  it("names the first full day when only later days are full", () => {
    const later = { startsOn: "2026-12-10", endsOn: "2026-12-20" };

    expect(firstFullDay(WEEK, times(5, later))).toBe("2026-12-10");
  });

  it("has room when the five never run on the same day", () => {
    const early = { startsOn: "2026-12-01", endsOn: "2026-12-08" };
    const late = { startsOn: "2026-12-09", endsOn: "2026-12-20" };

    expect(
      firstFullDay(WEEK, [...times(4, early), ...times(4, late)]),
    ).toBeNull();
  });

  it("has room next to five that end the day before, or start the day after", () => {
    const before = { startsOn: "2026-12-01", endsOn: "2026-12-06" };
    const after = { startsOn: "2026-12-14", endsOn: "2026-12-20" };

    expect(
      firstFullDay(WEEK, [...times(5, before), ...times(5, after)]),
    ).toBeNull();
  });
});
