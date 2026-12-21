import { describe, expect, it } from "vitest";
import {
  NEEDS_FOLLOW_UP,
  NEEDS_LEVEL,
  NEEDS_POINTS,
  NEEDS_TYPE_CODE,
  NEEDS_TYPE_NAME,
  parseViolationType,
  TYPE_NAME_TOO_LONG,
} from "./violation-type-input";

const GOOD = {
  code: " r_apel ",
  name: "  Terlambat makan komando  ",
  level: "late",
  points: "1",
  followUp: "binsik",
};

describe("parseViolationType", () => {
  it("keeps the code and the name without spaces around them, the level, the points and the follow-up", () => {
    expect(parseViolationType(GOOD)).toEqual({
      ok: true,
      value: {
        code: "r_apel",
        name: "Terlambat makan komando",
        level: "late",
        points: 1,
        followUp: "binsik",
      },
    });
  });

  it.each([
    ["Ab", NEEDS_TYPE_NAME],
    ["   ", NEEDS_TYPE_NAME],
    ["a".repeat(201), TYPE_NAME_TOO_LONG],
  ])("refuses the name %j", (name, error) => {
    expect(parseViolationType({ ...GOOD, name })).toEqual({
      ok: false,
      error,
    });
  });

  it.each(["", "Ringan", "severe"])("refuses the level %j", (level) => {
    expect(parseViolationType({ ...GOOD, level })).toEqual({
      ok: false,
      error: NEEDS_LEVEL,
    });
  });

  it.each(["", "0", "-5", "2.5", "1001", "abc", "1e2"])(
    "refuses the points %j",
    (points) => {
      expect(parseViolationType({ ...GOOD, points })).toEqual({
        ok: false,
        error: NEEDS_POINTS,
      });
    },
  );

  it.each(["1", "1000", " 15 "])("takes the points %j", (points) => {
    const parsed = parseViolationType({ ...GOOD, points });
    expect(parsed.ok).toBe(true);
  });

  it.each(["", "Binsik", "pembinaan"])(
    "refuses the follow-up %j",
    (followUp) => {
      expect(parseViolationType({ ...GOOD, followUp })).toEqual({
        ok: false,
        error: NEEDS_FOLLOW_UP,
      });
    },
  );

  it.each(["", "a", "R_apel", "r-apel", "r apel", "apel!", "a".repeat(33)])(
    "refuses the code %j",
    (code) => {
      expect(parseViolationType({ ...GOOD, code })).toEqual({
        ok: false,
        error: NEEDS_TYPE_CODE,
      });
    },
  );

  it.each(["ik", "ik_telat", "b2", "a".repeat(32)])(
    "takes the code %j",
    (code) => {
      expect(parseViolationType({ ...GOOD, code }).ok).toBe(true);
    },
  );
});
