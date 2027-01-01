import { describe, expect, it } from "vitest";
import { parseRolling } from "./cleaning-rolling-input";

const SENT = { moves: "4", way: "backward", jump: "3" };

describe("parseRolling", () => {
  it("reads a weekday or every day, a way, and a jump or the usual one", () => {
    expect(parseRolling(SENT)).toEqual({
      ok: true,
      value: { weekday: 4, backward: true, jump: 3 },
    });
    expect(parseRolling({ moves: "daily", way: "forward", jump: "" })).toEqual({
      ok: true,
      value: { weekday: null, backward: false, jump: null },
    });
  });

  it.each([
    { moves: "" },
    { moves: "7" },
    { way: "up" },
    { jump: "0" },
    { jump: "21" },
    { jump: "1.5" },
    { jump: "-1" },
  ])("refuses %j", (part) => {
    expect(parseRolling({ ...SENT, ...part }).ok).toBe(false);
  });
});
