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
  lateIds: [],
  menstruationIds: [],
  ghuslIds: [],
  excusedIds: [],
};

const CICI = "00000000-0000-4000-8000-0000000fa003";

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
        lateIds: [],
        menstruationIds: [],
        ghuslIds: [],
        excusedIds: [],
      },
    });
  });

  it("keeps those chosen Haid and Mandi wajib apart", () => {
    const parsed = parseFloorAttendance({
      ...SENT,
      presentIds: [],
      menstruationIds: [ANI],
      ghuslIds: [BUDI],
    });
    expect(parsed.ok && parsed.value.menstruationIds).toEqual([ANI]);
    expect(parsed.ok && parsed.value.ghuslIds).toEqual([BUDI]);
  });

  it("keeps those chosen Telat apart from those chosen Hadir", () => {
    const parsed = parseFloorAttendance({
      ...SENT,
      presentIds: [ANI],
      lateIds: [BUDI, CICI],
    });
    expect(parsed.ok && parsed.value.presentIds).toEqual([ANI]);
    expect(parsed.ok && parsed.value.lateIds).toEqual([BUDI, CICI]);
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
    ["one chosen Telat who is not a key", { lateIds: ["ani"] }],
    ["one chosen both Hadir and Telat", { lateIds: [ANI] }],
    ["one chosen both Hadir and Haid", { menstruationIds: [ANI] }],
    ["one chosen both Hadir and Mandi wajib", { ghuslIds: [BUDI] }],
    ["one chosen Haid who is not a key", { menstruationIds: ["x"] }],
    ["one left at Izin and chosen Hadir", { excusedIds: [ANI] }],
  ])("refuses %s", (_what, wrong) => {
    expect(parseFloorAttendance({ ...SENT, ...wrong })).toEqual(
      COUNT_INCOMPLETE,
    );
  });
});
