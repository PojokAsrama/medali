import { describe, expect, it } from "vitest";
import { enteredOn, placeOn, semesterInStageOf } from "./entered-semester";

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

describe("placeOn", () => {
  /** Periods that begin on these days, one after another. */
  const STARTS = ["2026-08-01", "2027-02-01", "2027-08-01", "2028-02-01"];

  function entered(semester: number, stage: number, semesterInStage = 1) {
    return { semester, stage, semesterInStage, semesterSetOn: "2026-10-12" };
  }

  it("keeps what was entered until a new period begins", () => {
    expect(placeOn(entered(3, 1), true, STARTS, "2027-01-31")).toEqual({
      semester: 3,
      stage: 1,
      semesterInStage: 1,
    });
  });

  it("moves an Aktif student on one semester for each period that begins, to the next Tahapan after two in one", () => {
    const from = entered(3, 1);

    expect(placeOn(from, true, STARTS, "2027-02-01")).toEqual({
      semester: 4,
      stage: 1,
      semesterInStage: 2,
    });
    expect(placeOn(from, true, STARTS, "2027-08-01")).toEqual({
      semester: 5,
      stage: 2,
      semesterInStage: 1,
    });
  });

  it("moves a student entered in the second semester of a Tahapan to the next one at the next period", () => {
    expect(placeOn(entered(2, 1, 2), true, STARTS, "2027-02-01")).toEqual({
      semester: 3,
      stage: 2,
      semesterInStage: 1,
    });
  });

  it("stays at Semester 8 and Pematangan once there", () => {
    expect(placeOn(entered(7, 4), true, STARTS, "2028-02-01")).toMatchObject({
      semester: 8,
      stage: 4,
    });
    expect(placeOn(entered(8, 3, 2), true, STARTS, "2028-02-01")).toMatchObject(
      { semester: 8, stage: 4 },
    );
  });

  it("does not move a student who is not Aktif", () => {
    expect(placeOn(entered(3, 1), false, STARTS, "2028-02-01")).toEqual({
      semester: 3,
      stage: 1,
      semesterInStage: 1,
    });
  });

  it("counts no period that began on or before the day the values were set", () => {
    const setOnStart = { ...entered(1, 1), semesterSetOn: "2027-02-01" };

    expect(placeOn(setOnStart, true, STARTS, "2027-03-01")).toMatchObject({
      semester: 1,
    });
  });
});
