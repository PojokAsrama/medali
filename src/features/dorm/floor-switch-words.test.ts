import { describe, expect, it } from "vitest";
import { parseFloorSwitch } from "./floor-switch-input";
import {
  type FloorSwitch,
  floorSwitchWords,
  isSwitchedOn,
} from "./floor-switch-words";

const STATE: FloorSwitch = {
  dorm: "dana_rakca",
  floor: 5,
  opensOn: "2026-12-28",
  changedBy: "Pengelola Uji",
  changedAt: new Date("2026-12-28T03:00:00Z"),
};

describe("what a floor's switch says", () => {
  it("is mati for a floor never changed", () => {
    expect(floorSwitchWords(undefined, "2026-12-28")).toBe(
      "Presensi dan pembersihan di MEDALI: mati",
    );
    expect(isSwitchedOn(undefined)).toBe(false);
  });

  it("tells an open floor from one that opens later, with who changed it", () => {
    expect(floorSwitchWords(STATE, "2026-12-28")).toContain("menyala sejak");
    expect(floorSwitchWords(STATE, "2026-12-27")).toContain("menyala mulai");
    expect(floorSwitchWords(STATE, "2026-12-28")).toContain("Pengelola Uji");
    expect(isSwitchedOn(STATE)).toBe(true);
  });

  it("is mati once turned off, still with who did it", () => {
    const off = { ...STATE, opensOn: null };
    const words = floorSwitchWords(off, "2026-12-28");

    expect(words).toContain(
      "Presensi dan pembersihan di MEDALI: mati. Diubah Pengelola Uji",
    );
    expect(isSwitchedOn(off)).toBe(false);
  });
});

describe("a switch as sent", () => {
  const sent = {
    dorm: "cipta_bakti",
    floor: "2",
    state: "on",
    opensOn: "2026-12-28",
  };

  it("takes turning a floor on from a date, and off without one", () => {
    const floor = { dorm: "cipta_bakti", floor: 2 };

    expect(parseFloorSwitch(sent)).toEqual({
      ok: true,
      value: { floor, opensOn: "2026-12-28" },
    });
    expect(parseFloorSwitch({ ...sent, state: "off", opensOn: "" })).toEqual({
      ok: true,
      value: { floor, opensOn: null },
    });
  });

  it("refuses a floor without commanders, no date and an unknown state", () => {
    for (const wrong of [
      { dorm: "elsewhere" },
      { floor: "1" },
      { opensOn: "" },
      { state: "" },
    ]) {
      expect(parseFloorSwitch({ ...sent, ...wrong }).ok).toBe(false);
    }
  });
});
