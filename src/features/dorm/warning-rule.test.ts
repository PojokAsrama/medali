import { describe, expect, it } from "vitest";
import {
  causesOf,
  letterMark,
  neededLevel,
  progressOf,
  type WarningStanding,
} from "./warning-rule";

function standing(more: Partial<WarningStanding> = {}): WarningStanding {
  return {
    counted: 0,
    points: 0,
    rejected: 0,
    hasFirst: false,
    hasSecond: false,
    ...more,
  };
}

describe("neededLevel", () => {
  it("calls for nothing under 50 points and with no rejected clarification", () => {
    expect(neededLevel(standing())).toBeNull();
    expect(neededLevel(standing({ points: 49, counted: 20 }))).toBeNull();
  });

  it("calls for SP 1 at 50 points or one rejected clarification, however many violations", () => {
    expect(neededLevel(standing({ points: 50, counted: 1 }))).toBe(1);
    expect(neededLevel(standing({ rejected: 1 }))).toBe(1);
    expect(neededLevel(standing({ points: 75, rejected: 3 }))).toBe(1);
  });

  it("after SP 1, calls for SP 2 at 100 points in all or a second rejected clarification", () => {
    const afterFirst = { hasFirst: true };
    expect(neededLevel(standing({ ...afterFirst, points: 99 }))).toBeNull();
    expect(neededLevel(standing({ ...afterFirst, rejected: 1 }))).toBeNull();
    expect(neededLevel(standing({ ...afterFirst, points: 100 }))).toBe(2);
    expect(neededLevel(standing({ ...afterFirst, rejected: 2 }))).toBe(2);
  });

  it("calls for nothing more once SP 2 is issued", () => {
    expect(
      neededLevel(
        standing({ hasFirst: true, hasSecond: true, points: 300, rejected: 5 }),
      ),
    ).toBeNull();
  });
});

describe("causesOf", () => {
  it("names the points and the rejected clarification behind SP 1", () => {
    expect(causesOf(standing({ points: 50, counted: 4 }), 1)).toEqual([
      "50 poin pelanggaran",
    ]);
    expect(causesOf(standing({ points: 12, rejected: 1 }), 1)).toEqual([
      "klarifikasi kehadiran ditolak",
    ]);
    expect(causesOf(standing({ points: 60, rejected: 2 }), 1)).toEqual([
      "60 poin pelanggaran",
      "klarifikasi kehadiran ditolak",
    ]);
  });

  it("names what came again behind SP 2, with how many times a clarification was rejected", () => {
    const afterFirst = { hasFirst: true };
    expect(causesOf(standing({ ...afterFirst, points: 100 }), 2)).toEqual([
      "100 poin pelanggaran",
    ]);
    expect(
      causesOf(standing({ ...afterFirst, points: 70, rejected: 2 }), 2),
    ).toEqual(["klarifikasi kehadiran ditolak lagi (2 kali)"]);
  });
});

describe("progressOf", () => {
  it("counts points toward the call for SP 1 out of 50, with how many are left", () => {
    expect(progressOf(standing({ points: 30 }))).toEqual({
      label: "Menuju panggilan SP 1",
      amount: "30/50",
      note: "20 poin lagi",
    });
    expect(progressOf(standing({ points: 65 }))).toEqual({
      label: "Menuju panggilan SP 1",
      amount: "50/50",
      note: "panggilan aktif",
    });
  });

  it("after SP 1, counts toward SP 2 out of 100 in all, and says when SP 2 is issued", () => {
    expect(progressOf(standing({ hasFirst: true, points: 80 }))).toEqual({
      label: "Menuju SP 2",
      amount: "80/100",
      note: "20 poin lagi",
    });
    expect(progressOf(standing({ hasFirst: true, points: 100 }))).toEqual({
      label: "Menuju SP 2",
      amount: "100/100",
      note: "panggilan aktif",
    });
    expect(
      progressOf(standing({ hasFirst: true, hasSecond: true, points: 130 })),
    ).toEqual({
      label: "Menuju SP 2",
      amount: "100/100",
      note: "SP 2 sudah terbit",
    });
  });
});

describe("letterMark", () => {
  it("is the highest SP issued, or none", () => {
    expect(letterMark(standing())).toBeNull();
    expect(letterMark(standing({ hasFirst: true }))).toBe(1);
    expect(letterMark(standing({ hasFirst: true, hasSecond: true }))).toBe(2);
  });
});
