import { describe, expect, it } from "vitest";
import {
  autoTarget,
  type PlaceCount,
  semesterCounts,
  studentsIn,
  tahapCount,
} from "./student-numbers";

const ODD_2026 = { startYear: 2026, term: "odd" } as const;

const PLACES: PlaceCount[] = [
  { semester: 1, stage: 1, students: 120 },
  { semester: 3, stage: 2, students: 110 },
  { semester: 5, stage: 3, students: 100 },
  { semester: 7, stage: 4, students: 90 },
];

describe("semesterCounts", () => {
  it("counts the students by their own Semester", () => {
    const counts = semesterCounts(PLACES, ODD_2026);

    expect(studentsIn(counts, 1)).toBe(120);
    expect(studentsIn(counts, 3)).toBe(110);
    expect(studentsIn(counts, 5)).toBe(100);
    expect(studentsIn(counts, 7)).toBe(90);
    expect(studentsIn(counts, 2)).toBe(0);
  });

  it("adds the students of one Semester in different Tahapan", () => {
    const counts = semesterCounts(
      [
        { semester: 8, stage: 4, students: 5 },
        { semester: 8, stage: 3, students: 3 },
      ],
      ODD_2026,
    );

    expect(studentsIn(counts, 8)).toBe(8);
  });

  it("gives no student a semester while no period runs", () => {
    const counts = semesterCounts(PLACES, null);

    for (let semester = 1; semester <= 8; semester++) {
      expect(studentsIn(counts, semester)).toBe(0);
    }
  });
});

describe("autoTarget", () => {
  const counts = semesterCounts(PLACES, ODD_2026);

  it("is the active students whose own Tahapan is the tahap of the activity's semester", () => {
    expect(autoTarget(counts, 3)).toBe(110);
    expect(autoTarget(counts, 4)).toBe(110);
    expect(autoTarget(counts, 2)).toBe(120);
  });

  it("counts both semesters of the tahap, and no other", () => {
    const counted = semesterCounts(
      [
        { semester: 6, stage: 3, students: 2 },
        { semester: 7, stage: 4, students: 4 },
        { semester: 8, stage: 4, students: 6 },
        { semester: 3, stage: 4, students: 1 },
      ],
      ODD_2026,
    );

    expect(autoTarget(counted, 7)).toBe(11);
    expect(autoTarget(counted, 8)).toBe(11);
    expect(autoTarget(counted, 5)).toBe(2);
  });

  it("is 0 for a tahap without active students", () => {
    expect(autoTarget(semesterCounts([], ODD_2026), 1)).toBe(0);
  });

  it("is 0 while no period runs", () => {
    const none = semesterCounts(PLACES, null);

    for (let semester = 1; semester <= 8; semester++) {
      expect(autoTarget(none, semester)).toBe(0);
    }
  });
});

describe("tahapCount", () => {
  it("counts each tahap by the students' own Tahapan, not by their Semester", () => {
    const counts = semesterCounts(
      [
        { semester: 1, stage: 1, students: 120 },
        { semester: 3, stage: 1, students: 7 },
        { semester: 3, stage: 2, students: 110 },
      ],
      ODD_2026,
    );

    expect([1, 2, 3, 4].map((no) => tahapCount(counts, no))).toEqual([
      127, 110, 0, 0,
    ]);
  });

  it("is 0 for every tahap while no period runs", () => {
    const counts = semesterCounts(PLACES, null);

    expect([1, 2, 3, 4].map((no) => tahapCount(counts, no))).toEqual([
      0, 0, 0, 0,
    ]);
  });
});
