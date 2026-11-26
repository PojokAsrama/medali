import { describe, expect, it } from "vitest";
import { COUNT_INCOMPLETE } from "./count-input";
import {
  parseFloorAttendance,
  type SentFloorAttendance,
} from "./floor-attendance-input";

const ANI = "00000000-0000-4000-8000-0000000fa001";
const BUDI = "00000000-0000-4000-8000-0000000fa002";

const SENT: SentFloorAttendance = {
  activityId: "00000000-0000-4000-8000-0000000fa0a1",
  day: "2026-11-26",
  dorm: "dana_rakca",
  floor: "3",
  version: "0",
  presentIds: [ANI, BUDI],
};

describe("parseFloorAttendance", () => {
  it("keeps the activity, the day, the floor, the version and those ticked Hadir", () => {
    expect(parseFloorAttendance(SENT)).toEqual({
      ok: true,
      value: {
        activityId: SENT.activityId,
        day: "2026-11-26",
        floor: { dorm: "dana_rakca", floor: 3 },
        version: 0,
        presentIds: [ANI, BUDI],
      },
    });
  });

  it("keeps a floor with nobody ticked", () => {
    const parsed = parseFloorAttendance({ ...SENT, presentIds: [] });
    expect(parsed.ok && parsed.value.presentIds).toEqual([]);
  });

  it.each([
    ["an activity that is not a key", { activityId: "x" }],
    ["a day that is not a date", { day: "2026-13-01" }],
    ["a dorm without floor commanders", { dorm: "wismantara_putra" }],
    ["a floor that is not 2 to 8", { floor: "9" }],
    ["floor 1, which has no floor commander", { floor: "1" }],
    ["a version that is not a number", { version: "satu" }],
    ["one ticked twice", { presentIds: [ANI, ANI] }],
    ["one ticked who is not a key", { presentIds: ["ani"] }],
  ])("refuses %s", (_what, wrong) => {
    expect(parseFloorAttendance({ ...SENT, ...wrong })).toEqual(
      COUNT_INCOMPLETE,
    );
  });
});
