import { describe, expect, it } from "vitest";
import {
  DEPARTURE_CLOSED,
  DEPARTURE_NOT_APPROVED,
  departureNotOpen,
  NEEDS_NO_DEPARTURE,
} from "./departure-messages";
import {
  departureFault,
  departureOpensAt,
  ownDepartureOf,
} from "./departure-rules";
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

describe("ownDepartureOf", () => {
  it("says when Lapor keluar asrama opens, offers it up to Kembali, and closes it after", () => {
    expect(ownDepartureOf(OUTING, null, on("2026-10-14T08:29"))).toEqual({
      kind: "opens",
      at: "14 Okt 2026, 08.30",
    });
    for (const now of ["2026-10-14T08:30", "2026-10-14T16:00"]) {
      expect(ownDepartureOf(OUTING, null, on(now))).toEqual({ kind: "open" });
    }
    expect(ownDepartureOf(OUTING, null, on("2026-10-14T16:01"))).toEqual({
      kind: "closed",
    });
  });

  it("shows Sudah lapor keluar with the server's time, also once the leave is Selesai", () => {
    const departure = { sentAt: on("2026-10-14T09:04") };
    const sent = { kind: "sent", sentAt: "14 Okt 2026, 09.04" };

    expect(ownDepartureOf(OUTING, departure, on("2026-10-14T10:00"))).toEqual(
      sent,
    );
    expect(
      ownDepartureOf(
        { ...OUTING, status: "completed" },
        departure,
        on("2026-10-15T10:00"),
      ),
    ).toEqual(sent);
  });

  it("shows nothing for ITMK and for leave that is not approved", () => {
    const now = on("2026-10-14T09:00");
    expect(
      ownDepartureOf({ ...OUTING, kind: "skip_activities" }, null, now),
    ).toEqual({ kind: "none" });
    for (const status of [
      "submitted",
      "rejected",
      "cancelled",
      "completed",
    ] as const) {
      expect(ownDepartureOf({ ...OUTING, status }, null, now)).toEqual({
        kind: "none",
      });
    }
  });
});
