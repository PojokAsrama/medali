import { describe, expect, it } from "vitest";
import {
  autoTarget,
  type StageCount,
  stageCounts,
  tahapCount,
} from "./student-numbers";

const ODD_2026 = { startYear: 2026, term: "odd" } as const;

const COUNTED: StageCount[] = [
  { stage: 1, students: 120 },
  { stage: 2, students: 110 },
  { stage: 3, students: 100 },
  { stage: 4, students: 90 },
];

describe("autoTarget", () => {
  const counts = stageCounts(COUNTED, ODD_2026);

  it("is the active students whose own Tahapan is the tahap of the activity's semester", () => {
    expect(autoTarget(counts, 3)).toBe(110);
    expect(autoTarget(counts, 4)).toBe(110);
    expect(autoTarget(counts, 2)).toBe(120);
  });

  it("counts both semesters of the tahap alike", () => {
    const counted = stageCounts([{ stage: 4, students: 11 }], ODD_2026);

    expect(autoTarget(counted, 7)).toBe(11);
    expect(autoTarget(counted, 8)).toBe(11);
    expect(autoTarget(counted, 5)).toBe(0);
  });

  it("is 0 for a tahap without active students", () => {
    expect(autoTarget(stageCounts([], ODD_2026), 1)).toBe(0);
  });

  it("is 0 while no period runs", () => {
    const none = stageCounts(COUNTED, null);

    for (let semester = 1; semester <= 8; semester++) {
      expect(autoTarget(none, semester)).toBe(0);
    }
  });
});

describe("tahapCount", () => {
  it("counts each tahap by the students' own Tahapan, adding the rows of one tahap", () => {
    const counts = stageCounts(
      [
        { stage: 1, students: 120 },
        { stage: 1, students: 7 },
        { stage: 2, students: 110 },
      ],
      ODD_2026,
    );

    expect([1, 2, 3, 4].map((no) => tahapCount(counts, no))).toEqual([
      127, 110, 0, 0,
    ]);
  });

  it("is 0 for every tahap while no period runs", () => {
    const counts = stageCounts(COUNTED, null);

    expect([1, 2, 3, 4].map((no) => tahapCount(counts, no))).toEqual([
      0, 0, 0, 0,
    ]);
  });
});
