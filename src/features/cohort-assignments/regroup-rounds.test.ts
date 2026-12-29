import { describe, expect, it } from "vitest";
import {
  type RegroupRound,
  roundToPrepare,
  roundToShow,
  shownRounds,
} from "./regroup-rounds";

const FIXED: RegroupRound = { round: 1, status: "fixed", isSetAside: false };

function draftOf(round: number, isSetAside = false): RegroupRound {
  return { round, status: "draft", isSetAside };
}

describe("roundToPrepare", () => {
  it("is the first regrouping of a Tahapan without one", () => {
    expect(roundToPrepare([])).toBe(1);
  });

  it("is a new one only once every other is fixed", () => {
    expect(roundToPrepare([FIXED])).toBe(2);
    expect(
      roundToPrepare([FIXED, { ...draftOf(2), status: "submitted" }]),
    ).toBe(2);
  });

  it("is the cancelled one, which is prepared again", () => {
    const rounds: RegroupRound[] = [{ ...draftOf(1), status: "cancelled" }];

    expect(roundToPrepare(rounds)).toBe(1);
  });
});

describe("a regrouping that was set aside", () => {
  it("waits until every other is fixed, and is then the one to prepare", () => {
    expect(roundToPrepare([draftOf(1), draftOf(2, true)])).toBe(1);
    expect(roundToPrepare([draftOf(1, true), draftOf(2)])).toBe(2);
    expect(roundToPrepare([FIXED, draftOf(2, true)])).toBe(2);
  });

  it("is not listed, and shown only to go on with", () => {
    const waiting = [draftOf(1), draftOf(2, true)];

    expect(shownRounds(waiting)).toEqual([draftOf(1)]);
    expect(roundToShow(waiting, 2, true)).toBeNull();
    expect(roundToShow([FIXED, draftOf(2, true)], 2, true)).toBe(2);
    expect(roundToShow([FIXED, draftOf(2, true)], 2, false)).toBeNull();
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
