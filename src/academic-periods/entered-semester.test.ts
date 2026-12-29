import { describe, expect, it } from "vitest";
import { enteredOn, movedOn, semesterInStageOf } from "./entered-semester";

describe("semesterInStageOf", () => {
  it.each([
    [2, 1],
    [4, 2],
    [6, 3],
    [8, 4],
  ])("counts semester %d as the second of tahap %d", (semester, stage) => {
    expect(semesterInStageOf(semester, stage)).toBe(2);
  });

  it.each([
    [1, 1],
    [3, 1],
    [3, 2],
    [5, 3],
    [7, 4],
    [4, 1],
    [8, 1],
    [1, 4],
  ])("counts semester %d as the first of tahap %d", (semester, stage) => {
    expect(semesterInStageOf(semester, stage)).toBe(1);
  });
});

describe("enteredOn", () => {
  const day = "2026-11-10";

  it("keeps a new pair as set that day, with its place in the tahap", () => {
    expect(enteredOn({ semester: 3, stage: 1 }, null, day)).toEqual({
      semester: 3,
      stage: 1,
      semesterInStage: 1,
      semesterSetOn: day,
    });
    expect(enteredOn({ semester: 2, stage: 1 }, null, day)).toMatchObject({
      semesterInStage: 2,
    });
  });

  it("counts a pair that differs from the student's now by the rule", () => {
    const now = { semester: 4, stage: 1, semesterInStage: 2 };
    expect(enteredOn({ semester: 4, stage: 2 }, now, day)).toMatchObject({
      semesterInStage: 2,
    });
    expect(enteredOn({ semester: 5, stage: 1 }, now, day)).toMatchObject({
      semesterInStage: 1,
    });
  });

  it("keeps the student's place in the tahap when the pair stays the same", () => {
    const now = { semester: 4, stage: 1, semesterInStage: 2 };
    expect(enteredOn({ semester: 4, stage: 1 }, now, day)).toEqual({
      semester: 4,
      stage: 1,
      semesterInStage: 2,
      semesterSetOn: day,
    });
  });
});

describe("movedOn", () => {
  function place(semester: number, stage: number, semesterInStage = 1) {
    return { semester, stage, semesterInStage };
  }

  it("keeps the place when no period began", () => {
    expect(movedOn(place(3, 1), 0)).toEqual(place(3, 1));
  });

  it("moves on one semester for each period that began, to the next Tahapan after two in one", () => {
    expect(movedOn(place(3, 1), 1)).toEqual(place(4, 1, 2));
    expect(movedOn(place(3, 1), 2)).toEqual(place(5, 2, 1));
  });

  it("moves a student in the second semester of a Tahapan to the next one", () => {
    expect(movedOn(place(2, 1, 2), 1)).toEqual(place(3, 2, 1));
  });

  it("moves on past Semester 8, staying in Pematangan", () => {
    expect(movedOn(place(8, 4, 2), 1)).toEqual(place(9, 4, 2));
    expect(movedOn(place(9, 4), 2)).toEqual(place(11, 4, 2));
  });

  it("stays at Semester 12 and Pematangan once there", () => {
    expect(movedOn(place(11, 4), 3)).toEqual(place(12, 4, 2));
    expect(movedOn(place(12, 3, 2), 3)).toEqual(place(12, 4, 2));
  });
});
