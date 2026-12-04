import { describe, expect, it } from "vitest";
import {
  choiceOfMark,
  choicesFor,
  countsAsPresent,
  isExcused,
  markOfChoice,
} from "./floor-choices";

const BOTH = { allowsMenstruation: true, allowsGhusl: true };
const NEITHER = { allowsMenstruation: false, allowsGhusl: false };

describe("choicesFor", () => {
  it("offers Hadir, Telat and Tidak hadir on an activity without the boxes", () => {
    expect(choicesFor("cipta_bakti", NEITHER, true)).toEqual([
      "present",
      "late",
      "absent",
    ]);
  });

  it("adds Haid for a resident of Cipta Bakti on an activity with Boleh Haid", () => {
    expect(choicesFor("cipta_bakti", BOTH, true)).toEqual([
      "present",
      "late",
      "absent",
      "menstruation",
    ]);
  });

  it("adds Mandi wajib for a resident of Dana Rakca on an activity with Boleh Mandi wajib, while it is not used up", () => {
    expect(choicesFor("dana_rakca", BOTH, true)).toEqual([
      "present",
      "late",
      "absent",
      "ghusl",
    ]);
    expect(choicesFor("dana_rakca", BOTH, false)).toEqual([
      "present",
      "late",
      "absent",
    ]);
  });

  it("offers neither to a resident of another dorm", () => {
    expect(choicesFor("wismantara_putra", BOTH, true)).toHaveLength(3);
    expect(choicesFor(null, BOTH, true)).toHaveLength(3);
  });
});

describe("the marks of Haid and Mandi wajib", () => {
  it("keep the reason without Tidak hadir, and give the choice back", () => {
    for (const choice of ["menstruation", "ghusl"] as const) {
      const mark = markOfChoice(choice);
      expect(mark).toEqual({ isAbsent: false, note: "", reason: choice });
      expect(choiceOfMark(mark)).toBe(choice);
      expect(isExcused(choice)).toBe(true);
      expect(countsAsPresent(choice)).toBe(false);
    }
    expect(isExcused("late")).toBe(false);
    expect(isExcused(undefined)).toBe(false);
  });
});
