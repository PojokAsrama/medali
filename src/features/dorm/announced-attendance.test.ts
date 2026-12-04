import { describe, expect, it } from "vitest";
import { shownMark } from "./announced-attendance";

describe("shownMark", () => {
  it("names Haid and Mandi wajib as Izin, with the reason only for one who may see it", () => {
    for (const reason of ["menstruation", "ghusl"] as const) {
      const mark = { isAbsent: false, reason };
      expect(shownMark(mark, true)).toEqual({ status: "leave", reason });
      expect(shownMark(mark, false)).toEqual({ status: "leave" });
    }
  });

  it("names Telat as Hadir with its reason for all, and the rest as kept", () => {
    expect(shownMark({ isAbsent: false, reason: "late" }, false)).toEqual({
      status: "present",
      reason: "late",
    });
    expect(shownMark({ isAbsent: true, reason: null }, true)).toEqual({
      status: "absent",
    });
    expect(shownMark({ isAbsent: false, reason: null }, false)).toEqual({
      status: "present",
    });
  });
});
