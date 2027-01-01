import { describe, expect, it } from "vitest";
import {
  choiceKey,
  NO_TEAM,
  parseChoice,
  parseKapingStart,
} from "./kaping-input";
import { KAPING_START_BAD, KI_NEEDS_DAYS } from "./kaping-messages";

describe("parseChoice", () => {
  it("reads a team, no team, and KI with its days once each", () => {
    expect(parseChoice("b", ["1"])).toEqual({
      ok: true,
      value: { group: "b", weekdays: [] },
    });
    expect(parseChoice("", [])).toEqual({ ok: true, value: NO_TEAM });
    expect(parseChoice("ki", ["4", "0", "4"])).toEqual({
      ok: true,
      value: { group: "ki", weekdays: [0, 4] },
    });
  });

  it("refuses KI without a day, and what is no team or day", () => {
    expect(parseChoice("ki", [])).toBe(KI_NEEDS_DAYS);
    expect(parseChoice("f", [])).toBeNull();
    expect(parseChoice("ki", ["7"])).toBeNull();
  });
});

describe("choiceKey", () => {
  it("is the same for the same choice whatever the order of the days", () => {
    expect(choiceKey({ group: "ki", weekdays: [4, 1] })).toBe("ki:1,4");
    expect(choiceKey({ group: "a", weekdays: [] })).toBe("a");
    expect(choiceKey(NO_TEAM)).toBe("");
  });
});

describe("parseKapingStart", () => {
  it("takes today up to a year ahead", () => {
    const today = "2027-01-05";
    expect(parseKapingStart(today, today)).toEqual({ ok: true, value: today });
    expect(parseKapingStart("2028-01-06", today).ok).toBe(true);
    expect(parseKapingStart("2028-01-07", today)).toBe(KAPING_START_BAD);
    expect(parseKapingStart("2027-01-04", today)).toBe(KAPING_START_BAD);
    expect(parseKapingStart("besok", today)).toBe(KAPING_START_BAD);
  });
});
