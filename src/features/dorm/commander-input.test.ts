import { describe, expect, it } from "vitest";
import { parseCommanderChoice } from "./commander-input";
import { CHOICE_INCOMPLETE } from "./commander-messages";

const SENT = {
  dorm: "cipta_bakti",
  floor: "2",
  day: "2026-11-27",
  room: "213",
};

describe("parseCommanderChoice", () => {
  it("takes the floor, the date and the room the form holds", () => {
    expect(parseCommanderChoice(SENT)).toEqual({
      ok: true,
      value: {
        floor: { dorm: "cipta_bakti", floor: 2 },
        day: "2026-11-27",
        room: "213",
      },
    });
  });

  it.each([
    { dorm: "wismantara_putra" },
    { floor: "1" },
    { floor: "9" },
    { floor: "dua" },
    { day: "27-11-2026" },
    { room: "" },
    { room: "2".repeat(21) },
  ])("refuses %j", (wrong) => {
    expect(parseCommanderChoice({ ...SENT, ...wrong })).toEqual(
      CHOICE_INCOMPLETE,
    );
  });
});
