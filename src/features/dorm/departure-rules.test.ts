import { describe, expect, it } from "vitest";
import {
  DEPARTURE_CLOSED,
  DEPARTURE_NOT_APPROVED,
  departureNotOpen,
  NEEDS_NO_DEPARTURE,
} from "./departure-messages";
import { departureFault, departureOpensAt } from "./departure-rules";
import { ALREADY_BACK } from "./return-messages";
import type { ReturningLeave } from "./return-rules";

/** A time on campus, such as 2026-10-14T16:00, as a moment. */
function on(time: string): Date {
  return new Date(`${time}:00+07:00`);
}

const OUTING: ReturningLeave = {
  kind: "outing",
  status: "approved",
  startsAt: on("2026-10-14T09:00"),
  endsAt: on("2026-10-14T16:00"),
};

describe("departureOpensAt", () => {
  it("is 30 minutes before Berangkat", () => {
    expect(departureOpensAt(OUTING)).toEqual(on("2026-10-14T08:30"));
  });
});

describe("departureFault", () => {
  it("takes a report from 30 minutes before Berangkat up to Kembali", () => {
    for (const at of [
      "2026-10-14T08:30",
      "2026-10-14T12:00",
      "2026-10-14T16:00",
    ]) {
      expect(departureFault(OUTING, on(at))).toBeNull();
    }
    expect(
      departureFault({ ...OUTING, kind: "special" }, on("2026-10-14T09:00")),
    ).toBeNull();
  });

  it("refuses one before it opens, saying when it opens, and one after Kembali", () => {
    expect(departureFault(OUTING, on("2026-10-14T08:29"))).toEqual(
      departureNotOpen("14 Okt 2026, 08.30"),
    );
    expect(departureFault(OUTING, on("2026-10-14T16:01"))).toEqual(
      DEPARTURE_CLOSED,
    );
  });

  it("asks none for ITMK, and refuses leave that is not approved or is Selesai", () => {
    const at = on("2026-10-14T09:00");
    expect(departureFault({ ...OUTING, kind: "skip_activities" }, at)).toEqual(
      NEEDS_NO_DEPARTURE,
    );
    for (const status of ["submitted", "rejected", "cancelled"] as const) {
      expect(departureFault({ ...OUTING, status }, at)).toEqual(
        DEPARTURE_NOT_APPROVED,
      );
    }
    expect(departureFault({ ...OUTING, status: "completed" }, at)).toEqual(
      ALREADY_BACK,
    );
  });
});
