import { describe, expect, it } from "vitest";
import {
  causesOf,
  neededLevel,
  progressOf,
  type WarningStanding,
} from "./warning-rule";

function standing(more: Partial<WarningStanding> = {}): WarningStanding {
  return { counted: 0, points: 0, rejected: 0, issued: null, ...more };
}

describe("neededLevel", () => {
  it("calls for nothing under 31 points and with no rejected clarification", () => {
    expect(neededLevel(standing())).toBeNull();
    expect(neededLevel(standing({ points: 30, counted: 20 }))).toBeNull();
  });

  it("calls for SP 1 at 31 points or one rejected clarification, however many violations", () => {
    expect(neededLevel(standing({ points: 31, counted: 1 }))).toBe(1);
    expect(neededLevel(standing({ rejected: 1 }))).toBe(1);
  });

  it("calls for one SP at a time, however many points", () => {
    expect(neededLevel(standing({ points: 90, rejected: 3 }))).toBe(1);
    expect(neededLevel(standing({ issued: 1, points: 90 }))).toBe(2);
    expect(neededLevel(standing({ issued: 2, points: 90 }))).toBe(3);
  });

  it("after SP 1, calls for SP 2 at 46 points in all or a second rejected clarification", () => {
    expect(neededLevel(standing({ issued: 1, points: 45 }))).toBeNull();
    expect(neededLevel(standing({ issued: 1, rejected: 1 }))).toBeNull();
    expect(neededLevel(standing({ issued: 1, points: 46 }))).toBe(2);
    expect(neededLevel(standing({ issued: 1, rejected: 2 }))).toBe(2);
  });

  it("after SP 2, calls for SP 3 at 61 points in all or a third rejected clarification", () => {
    expect(neededLevel(standing({ issued: 2, points: 60 }))).toBeNull();
    expect(neededLevel(standing({ issued: 2, rejected: 2 }))).toBeNull();
    expect(neededLevel(standing({ issued: 2, points: 61 }))).toBe(3);
    expect(neededLevel(standing({ issued: 2, rejected: 3 }))).toBe(3);
  });

  it("calls for nothing more once SP 3 is issued", () => {
    expect(
      neededLevel(standing({ issued: 3, points: 300, rejected: 5 })),
    ).toBeNull();
  });
});

describe("causesOf", () => {
  it("names the points and the rejected clarification behind SP 1", () => {
    expect(causesOf(standing({ points: 31, counted: 4 }), 1)).toEqual([
      "31 poin pelanggaran",
    ]);
    expect(causesOf(standing({ points: 12, rejected: 1 }), 1)).toEqual([
      "klarifikasi kehadiran ditolak",
    ]);
    expect(causesOf(standing({ points: 40, rejected: 2 }), 1)).toEqual([
      "40 poin pelanggaran",
      "klarifikasi kehadiran ditolak",
    ]);
  });

  it("names what came again behind SP 2, with how many times a clarification was rejected", () => {
    expect(causesOf(standing({ issued: 1, points: 46 }), 2)).toEqual([
      "46 poin pelanggaran",
    ]);
    expect(
      causesOf(standing({ issued: 1, points: 40, rejected: 2 }), 2),
    ).toEqual(["klarifikasi kehadiran ditolak lagi (2 kali)"]);
  });
});

describe("progressOf", () => {
  it("counts points toward the call for SP 1 out of 31, with how many are left", () => {
    expect(progressOf(standing({ points: 20 }))).toEqual({
      label: "Menuju panggilan SP 1",
      amount: "20/31",
      note: "11 poin lagi",
    });
    expect(progressOf(standing({ points: 35 }))).toEqual({
      label: "Menuju panggilan SP 1",
      amount: "31/31",
      note: "panggilan aktif",
    });
  });

  it("after SP 1, counts toward SP 2 out of 46 in all", () => {
    expect(progressOf(standing({ issued: 1, points: 40 }))).toEqual({
      label: "Menuju SP 2",
      amount: "40/46",
      note: "6 poin lagi",
    });
    expect(progressOf(standing({ issued: 1, points: 46 }))).toEqual({
      label: "Menuju SP 2",
      amount: "46/46",
      note: "panggilan aktif",
    });
  });

  it("after SP 2, counts toward SP 3 out of 61 in all, and says when SP 3 is issued", () => {
    expect(progressOf(standing({ issued: 2, points: 50 }))).toEqual({
      label: "Menuju SP 3",
      amount: "50/61",
      note: "11 poin lagi",
    });
    expect(progressOf(standing({ issued: 3, points: 130 }))).toEqual({
      label: "Menuju SP 3",
      amount: "61/61",
      note: "SP 3 sudah terbit",
    });
  });
});
