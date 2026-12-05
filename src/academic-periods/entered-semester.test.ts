import { describe, expect, it } from "vitest";
import { semesterInStageOf } from "./entered-semester";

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
