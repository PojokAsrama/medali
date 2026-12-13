import { describe, expect, it } from "vitest";
import {
  firstProposedDay,
  isTimeToPropose,
  proposalsAnnouncedAt,
  proposedFor,
  proposedMark,
} from "./violation-proposal";

describe("proposedMark", () => {
  it.each([
    ["Telat", { isAbsent: false, reason: "late" }, "late"],
    ["Tidak hadir", { isAbsent: true, reason: null }, "absent"],
    ["Hadir", { isAbsent: false, reason: null }, null],
    ["Haid", { isAbsent: false, reason: "menstruation" }, null],
    ["Mandi wajib", { isAbsent: false, reason: "ghusl" }, null],
  ] as const)("of %s", (_words, mark, proposed) => {
    expect(proposedMark(mark)).toBe(proposed);
  });
});

describe("proposedFor", () => {
  const LATE = { isAbsent: false, reason: "late" } as const;
  const ABSENT = { isAbsent: true, reason: null };
  const PRESENT = { isAbsent: false, reason: null };

  it("gives the type the activity has for the mark", () => {
    const types = { late: "telat", absent: "tidak hadir" };

    expect(proposedFor(LATE, types)).toBe("telat");
    expect(proposedFor(ABSENT, types)).toBe("tidak hadir");
    expect(proposedFor(PRESENT, types)).toBeNull();
  });

  it("gives nothing for a mark whose type is Tidak ada", () => {
    expect(proposedFor(LATE, { late: null, absent: "x" })).toBeNull();
    expect(proposedFor(ABSENT, { late: "x", absent: null })).toBeNull();
  });
});

describe("isTimeToPropose", () => {
  const held = { day: "2026-10-14", startTime: "18:00" };

  it.each([
    ["59 minutes after the start", "2026-10-14T18:59:59+07:00", false],
    ["60 minutes after the start", "2026-10-14T19:00:00+07:00", true],
    ["before the start", "2026-10-14T17:00:00+07:00", false],
    ["the day after", "2026-10-15T05:00:00+07:00", true],
  ])("%s", (_words, at, isTime) => {
    expect(isTimeToPropose(held, new Date(at))).toBe(isTime);
  });

  it("waits across midnight for an activity that starts after 23:00", () => {
    const late = { day: "2026-10-14", startTime: "23:30" };

    expect(isTimeToPropose(late, new Date("2026-10-15T00:29:59+07:00"))).toBe(
      false,
    );
    expect(isTimeToPropose(late, new Date("2026-10-15T00:30:00+07:00"))).toBe(
      true,
    );
  });
});

describe("firstProposedDay", () => {
  it("is 7 days before the day on campus, not the day by the server's own clock", () => {
    expect(firstProposedDay(new Date("2026-10-14T16:59:00Z"))).toBe(
      "2026-10-07",
    );
    expect(firstProposedDay(new Date("2026-10-14T17:00:00Z"))).toBe(
      "2026-10-08",
    );
  });
});

describe("proposalsAnnouncedAt", () => {
  const TONIGHT = new Date("2026-10-12T19:45:00+07:00");
  const TOMORROW = new Date("2026-10-13T19:45:00+07:00");

  it.each([
    ["2026-10-12T00:00:00+07:00", TONIGHT],
    ["2026-10-12T06:30:00+07:00", TONIGHT],
    ["2026-10-12T19:44:59+07:00", TONIGHT],
    ["2026-10-12T19:45:00+07:00", TONIGHT],
    ["2026-10-12T19:45:01+07:00", TOMORROW],
    ["2026-10-12T23:59:59+07:00", TOMORROW],
    ["2026-10-13T00:00:00+07:00", TOMORROW],
  ])("announces what is scheduled at %s at the next 19.45", (press, at) => {
    expect(proposalsAnnouncedAt(new Date(press))).toEqual(at);
  });

  it("goes into the next month and the next year", () => {
    expect(proposalsAnnouncedAt(new Date("2026-12-31T20:00:00+07:00"))).toEqual(
      new Date("2027-01-01T19:45:00+07:00"),
    );
  });
});
