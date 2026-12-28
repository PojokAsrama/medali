import { describe, expect, it } from "vitest";
import {
  type RegroupRound,
  roundToPrepare,
  roundToShow,
} from "./regroup-rounds";

const FIXED: RegroupRound = { round: 1, status: "fixed" };

describe("roundToPrepare", () => {
  it("is the first regrouping of a Tahapan without one", () => {
    expect(roundToPrepare([])).toBe(1);
  });

  it("is a new one only once every other is fixed", () => {
    expect(roundToPrepare([FIXED])).toBe(2);
    expect(roundToPrepare([FIXED, { round: 2, status: "submitted" }])).toBe(2);
  });

  it("is the cancelled one, which is prepared again", () => {
    const rounds: RegroupRound[] = [{ round: 1, status: "cancelled" }];

    expect(roundToPrepare(rounds)).toBe(1);
  });
});

describe("roundToShow", () => {
  it("is a regrouping that is there, for every account that reads", () => {
    expect(roundToShow([FIXED], 1, false)).toBe(1);
  });

  it("is a new one only for an account that prepares", () => {
    expect(roundToShow([FIXED], 2, true)).toBe(2);
    expect(roundToShow([FIXED], 2, false)).toBeNull();
  });

  it("is none for an address that names no regrouping, or a made-up one", () => {
    expect(roundToShow([FIXED], null, true)).toBeNull();
    expect(roundToShow([FIXED], 9, true)).toBeNull();
  });
});
