import { describe, expect, it } from "vitest";
import {
  clampTargetSize,
  DEFAULT_TARGET_SIZE,
  groupCount,
  LARGEST_TARGET_SIZE,
} from "./target-size";

describe("clampTargetSize", () => {
  it("starts at 30", () => {
    expect(DEFAULT_TARGET_SIZE).toBe(30);
  });

  it.each([1, 3, 25, 30, 35, 40, 400])("keeps %i", (size) => {
    expect(clampTargetSize(size)).toBe(size);
  });

  it("brings a size under 1 up to 1, and one too large to keep down to the largest", () => {
    expect(clampTargetSize(-3)).toBe(1);
    expect(clampTargetSize(0.4)).toBe(1);
    expect(clampTargetSize(40000)).toBe(LARGEST_TARGET_SIZE);
    expect(clampTargetSize(Number.POSITIVE_INFINITY)).toBe(LARGEST_TARGET_SIZE);
  });

  it("rounds to a whole number", () => {
    expect(clampTargetSize(29.6)).toBe(30);
    expect(clampTargetSize(34.9)).toBe(35);
  });

  it("takes what is no number, and 0, as 30", () => {
    expect(clampTargetSize(Number.NaN)).toBe(30);
    expect(clampTargetSize(0)).toBe(30);
  });
});

describe("groupCount", () => {
  it.each([
    [60, 30, 2],
    [90, 30, 3],
    [34, 30, 1],
    [1, 30, 1],
    [70, 35, 2],
    [100, 30, 3],
    [40, 30, 1],
    [70, 25, 3],
    [100, 10, 10],
    [12, 3, 4],
    [7, 1, 7],
    [100, 90, 1],
  ])(
    "makes of %i students at a target of %i: %i groups, with no limit on their size",
    (students, target, groups) => {
      expect(groupCount(students, target)).toBe(groups);
    },
  );

  it("makes one group of fewer students than the target, and none of nobody", () => {
    expect(groupCount(12, 30)).toBe(1);
    expect(groupCount(0, 30)).toBe(0);
  });
});
