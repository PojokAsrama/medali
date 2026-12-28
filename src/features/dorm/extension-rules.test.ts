import { describe, expect, it } from "vitest";
import {
  EXTENSION_TOO_FAR,
  EXTENSION_TOO_LONG,
  type ExtendableLeave,
  extensionFault,
  ITMK_NOT_EXTENDED,
  latestExtension,
  newEndFault,
  notExtendable,
  notLaterThan,
  offersExtension,
} from "./extension-rules";
import { LEAVE_STATUSES } from "./leave-ids";

const OUTING: ExtendableLeave = {
  kind: "outing",
  status: "approved",
  specialReason: null,
};
const SICK: ExtendableLeave = {
  kind: "special",
  status: "approved",
  specialReason: "sick",
};
const FAMILY: ExtendableLeave = { ...SICK, specialReason: "family" };
const ITMK: ExtendableLeave = { ...OUTING, kind: "skip_activities" };

function at(time: string): Date {
  return new Date(`2026-10-${time}:00+07:00`);
}

const TIMES = { startsAt: at("14T09:00"), endsAt: at("14T17:00") };
const SHOWN = "14 Okt 2026, 17.00";

describe("offersExtension", () => {
  it("offers every leave with a return to a role that extends all, and only sick leave to BAM - Kesehatan", () => {
    expect(offersExtension("all", OUTING)).toBe(true);
    expect(offersExtension("all", FAMILY)).toBe(true);
    expect(offersExtension("sick", SICK)).toBe(true);
    expect(offersExtension("sick", OUTING)).toBe(false);
    expect(offersExtension("sick", FAMILY)).toBe(false);
    expect(offersExtension("none", SICK)).toBe(false);
  });

  it("offers nothing on ITMK or on leave that is not approved", () => {
    expect(offersExtension("all", ITMK)).toBe(false);
    for (const status of LEAVE_STATUSES) {
      expect(offersExtension("all", { ...SICK, status })).toBe(
        status === "approved",
      );
    }
  });
});

describe("extensionFault", () => {
  it("refuses ITMK and every status but Disetujui", () => {
    expect(extensionFault(OUTING)).toBeNull();
    expect(extensionFault(ITMK)).toBe(ITMK_NOT_EXTENDED);
    expect(extensionFault({ ...OUTING, status: "completed" })).toEqual(
      notExtendable("completed"),
    );
    expect(extensionFault({ ...OUTING, status: "submitted" })?.error).toContain(
      "diajukan",
    );
  });
});

describe("newEndFault", () => {
  it("takes a later time up to 24 hours after the return time now", () => {
    expect(newEndFault(TIMES, at("14T17:01"), SHOWN)).toBeNull();
    expect(newEndFault(TIMES, at("15T17:00"), SHOWN)).toBeNull();
    expect(newEndFault(TIMES, at("15T17:01"), SHOWN)).toBe(EXTENSION_TOO_FAR);
  });

  it("refuses the same time and an earlier one, as leave is never made shorter", () => {
    const refused = notLaterThan(SHOWN);
    expect(newEndFault(TIMES, at("14T17:00"), SHOWN)).toEqual(refused);
    expect(newEndFault(TIMES, at("14T16:00"), SHOWN)).toEqual(refused);
  });

  it("keeps the whole leave within 30 days", () => {
    const long = { startsAt: at("01T09:00"), endsAt: at("30T21:00") };
    expect(newEndFault(long, at("31T09:00"), SHOWN)).toBeNull();
    expect(newEndFault(long, at("31T09:01"), SHOWN)).toBe(EXTENSION_TOO_LONG);
    expect(latestExtension(long.startsAt, long.endsAt)).toEqual(at("31T09:00"));
  });

  it("gives 24 hours as the latest time of short leave", () => {
    expect(latestExtension(TIMES.startsAt, TIMES.endsAt)).toEqual(
      at("15T17:00"),
    );
  });
});
