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
  enteredAt: ANNOUNCED,
  fromFile: false,
  enteredBy: ENTERER,
  cancelledAt: null,
  reducedAt: null,
  clearedAt: null,
  removedAt: null,
  punishment: "warning",
  appeal: null,
  appealDecidedAt: null,
  latestLetterAt: null,
};

const RECORDER: RemovalRights = { entered: true, any: false };
const KI: RemovalRights = { entered: true, any: true };

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function at(ms: number): Date {
  return new Date(ANNOUNCED.getTime() + ms);
}

describe("removalStanding of a violation from a file", () => {
  const FROM_FILE = { ...VIOLATION, fromFile: true };

  it("is refused once an SP issued after its announcement counted it, once Masa advokasi BAM was over", () => {
    // 21:00 on 12 October counts from 00:00 on 14 October, 27 hours later.
    const counted = { ...FROM_FILE, latestLetterAt: at(27 * HOUR) };
    const before = { ...FROM_FILE, latestLetterAt: at(27 * HOUR - 1) };

    expect(removalStanding(counted, OTHER, KI, at(2 * DAY))).toBe("in_letter");
    expect(removalStanding(before, OTHER, KI, at(2 * DAY))).toBe("removable");
  });

  it("is allowed when the SP was issued before the file was saved", () => {
    const row = {
      ...FROM_FILE,
      enteredAt: at(35 * HOUR),
      latestLetterAt: at(34 * HOUR),
    };

    expect(removalStanding(row, OTHER, KI, at(36 * HOUR))).toBe("removable");
  });
});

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

describe("removalStanding with an SP issued in the semester of the violation", () => {
  it("refuses a violation that had gone up to Pengelola Asrama before the SP was issued", () => {
    const counted = { ...VIOLATION, latestLetterAt: at(3 * HOUR) };

    expect(removalStanding(counted, OTHER, KI, at(4 * HOUR))).toBe("in_letter");
  });

  it("still lets it be removed when the SP was issued before its appeal time ended", () => {
    const early = { ...VIOLATION, latestLetterAt: at(3 * HOUR - 1) };

    expect(removalStanding(early, OTHER, KI, at(4 * HOUR))).toBe("removable");
  });

  it("refuses one whose appeal was rejected before the SP, and not one rejected after it", () => {
    const rejected = {
      ...VIOLATION,
      appeal: "rejected" as const,
      appealDecidedAt: at(5 * HOUR),
    };

    expect(
      removalStanding(
        { ...rejected, latestLetterAt: at(5 * HOUR) },
        OTHER,
        KI,
        at(6 * HOUR),
      ),
    ).toBe("in_letter");
    expect(
      removalStanding(
        { ...rejected, latestLetterAt: at(5 * HOUR - 1) },
        OTHER,
        KI,
        at(6 * HOUR),
      ),
    ).toBe("removable");
  });

  it("lets a violation that never went up be removed: its appeal waiting or accepted, or Klarifikasi ke BAM", () => {
    const letter = { latestLetterAt: at(DAY) };
    for (const violation of [
      { ...VIOLATION, ...letter, appeal: "waiting" as const },
      {
        ...VIOLATION,
        ...letter,
        appeal: "accepted" as const,
        appealDecidedAt: at(HOUR),
      },
      { ...VIOLATION, ...letter, punishment: "bam_clarification" as const },
    ]) {
      expect(removalStanding(violation, OTHER, KI, at(2 * DAY))).toBe(
        "removable",
      );
    }
  });
});
