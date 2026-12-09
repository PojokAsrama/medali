import { describe, expect, it } from "vitest";
import {
  REMOVAL_REASON_TOO_LONG,
  REMOVAL_REASON_TOO_SHORT,
  type RemovalRights,
  type RemovedViolation,
  removalReasonFault,
  removalStanding,
} from "./removal-rules";

const ENTERER = "akun-pencatat";
const OTHER = "akun-lain";

// 21:00 on campus on 12 October 2026.
const ANNOUNCED = new Date("2026-10-12T14:00:00Z");

const VIOLATION: RemovedViolation = {
  announcedAt: ANNOUNCED,
  enteredBy: ENTERER,
  cancelledAt: null,
  reducedAt: null,
  removedAt: null,
};

const RECORDER: RemovalRights = { entered: true, any: false };
const KI: RemovalRights = { entered: true, any: true };

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function at(ms: number): Date {
  return new Date(ANNOUNCED.getTime() + ms);
}

describe("removalStanding", () => {
  it("lets the one who entered it remove it on the campus day of its announcement, up to 23:59", () => {
    const lastMoment = new Date("2026-10-12T16:59:59Z");

    expect(removalStanding(VIOLATION, ENTERER, RECORDER, ANNOUNCED)).toBe(
      "removable",
    );
    expect(removalStanding(VIOLATION, ENTERER, RECORDER, lastMoment)).toBe(
      "removable",
    );
  });

  it("refuses the one who entered it from the next campus day on", () => {
    const nextDay = new Date("2026-10-12T17:00:00Z");

    expect(removalStanding(VIOLATION, ENTERER, RECORDER, nextDay)).toBe(
      "too_late",
    );
  });

  it("refuses another recorder who did not enter it, even on the day", () => {
    expect(removalStanding(VIOLATION, OTHER, RECORDER, ANNOUNCED)).toBe(
      "not_allowed",
    );
  });

  it("lets BAM - KI and BAM - Kabid Sisfo remove it up to 7 days after its announcement, and not after", () => {
    expect(removalStanding(VIOLATION, OTHER, KI, at(7 * DAY))).toBe(
      "removable",
    );
    expect(removalStanding(VIOLATION, OTHER, KI, at(7 * DAY + 1))).toBe(
      "too_late",
    );
  });

  it("refuses before its announcement, once cancelled, once reduced and once removed", () => {
    const before = at(-1);

    expect(removalStanding(VIOLATION, OTHER, KI, before)).toBe("not_announced");
    expect(
      removalStanding(
        { ...VIOLATION, cancelledAt: before },
        OTHER,
        KI,
        ANNOUNCED,
      ),
    ).toBe("not_announced");
    expect(
      removalStanding(
        { ...VIOLATION, reducedAt: at(4 * HOUR) },
        ENTERER,
        KI,
        at(5 * HOUR),
      ),
    ).toBe("reduced");
    expect(
      removalStanding(
        { ...VIOLATION, removedAt: at(HOUR) },
        ENTERER,
        KI,
        at(2 * HOUR),
      ),
    ).toBe("removed");
  });
});

describe("removalReasonFault", () => {
  it("asks for 5 letters at least and 500 at most, without spaces around them", () => {
    expect(removalReasonFault("  abcd  ")).toBe(REMOVAL_REASON_TOO_SHORT);
    expect(removalReasonFault("abcde")).toBeNull();
    expect(removalReasonFault("a".repeat(500))).toBeNull();
    expect(removalReasonFault("a".repeat(501))).toBe(REMOVAL_REASON_TOO_LONG);
  });
});
