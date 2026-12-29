import { describe, expect, it } from "vitest";
import {
  choiceOfMark,
  choicesFor,
  countsAsPresent,
  FLOOR_CHOICE_WORDS,
  fillsHaidOnly,
  isExcused,
  markOfChoice,
  NO_SIGHT,
  seesEverywhere,
  seesFloor,
  seesReasonAt,
  shownChoice,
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

describe("ReasonSight", () => {
  const FLOOR_3 = { dorm: "dana_rakca", floor: 3 } as const;
  const commander = { dorms: [], floor: FLOOR_3 } as const;
  const kordum = { dorms: ["cipta_bakti"], floor: null } as const;

  it("takes in every resident of the dorms it holds, and of the floor it commands", () => {
    expect(seesReasonAt(kordum, { dorm: "cipta_bakti", room: "512" })).toBe(
      true,
    );
    expect(seesReasonAt(kordum, { dorm: "dana_rakca", room: "301" })).toBe(
      false,
    );
    expect(seesReasonAt(commander, { dorm: "dana_rakca", room: "334" })).toBe(
      true,
    );
    expect(seesReasonAt(commander, { dorm: "dana_rakca", room: "401" })).toBe(
      false,
    );
    expect(seesReasonAt(NO_SIGHT, { dorm: "dana_rakca", room: "301" })).toBe(
      false,
    );
  });

  it("takes in a whole floor of the dorms it holds, or the one it commands", () => {
    expect(seesFloor(commander, FLOOR_3)).toBe(true);
    expect(seesFloor(commander, { ...FLOOR_3, floor: 4 })).toBe(false);
    expect(seesFloor(kordum, { dorm: "cipta_bakti", floor: 2 })).toBe(true);
    expect(seesFloor(NO_SIGHT, FLOOR_3)).toBe(false);
  });

  it("says when it takes in both dorms", () => {
    expect(
      seesEverywhere({ dorms: ["dana_rakca", "cipta_bakti"], floor: null }),
    ).toBe(true);
    expect(seesEverywhere(kordum)).toBe(false);
  });

  it("shows Haid and Mandi wajib it does not take in as Izin, and every other choice as it is", () => {
    expect(shownChoice("ghusl", false)).toBe("excused");
    expect(shownChoice("menstruation", false)).toBe("excused");
    expect(shownChoice("ghusl", true)).toBe("ghusl");
    expect(shownChoice("late", false)).toBe("late");
    expect(FLOOR_CHOICE_WORDS.excused).toBe("Izin");
  });
});

describe("fillsHaidOnly", () => {
  it("is true of the groups without a Muslim only", () => {
    expect(fillsHaidOnly(["catholic"])).toBe(true);
    expect(fillsHaidOnly(["hindu", "buddhist"])).toBe(true);
    expect(fillsHaidOnly(["islam"])).toBe(false);
    expect(fillsHaidOnly("every_religion")).toBe(false);
    expect(fillsHaidOnly([])).toBe(false);
  });
});
