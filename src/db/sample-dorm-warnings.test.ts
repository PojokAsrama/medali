import { describe, expect, it } from "vitest";
import { campusDay } from "@/academic-periods/campus-day";
import { violationStatus } from "@/features/dorm/violation-status";
import { SAMPLE_VIOLATION_RESIDENTS } from "./sample-dorm-violations";
import {
  SAMPLE_WARNING_POINTS,
  SAMPLE_WARNING_RESIDENTS,
  SAMPLE_WARNING_TYPE_NAMES,
  sampleDormWarnings,
} from "./sample-dorm-warnings";

// 10:00 on campus on 14 October 2026.
const NOW = new Date("2026-10-14T03:00:00Z");
const PERIOD_START = "2026-08-01";

describe("sampleDormWarnings", () => {
  const { violations, letters } = sampleDormWarnings(NOW, PERIOD_START);
  const { called, firstLetter, secondLetter, thirdLetter, handledLetter } =
    SAMPLE_WARNING_RESIDENTS;
  const pointsOf = (resident: number) =>
    violations.filter((violation) => violation.resident === resident).length *
    SAMPLE_WARNING_POINTS;

  it("gives one resident 40 points, one 50 and three 70, none of the other sample violations' residents", () => {
    expect(pointsOf(called)).toBe(40);
    expect(pointsOf(firstLetter)).toBe(50);
    expect(pointsOf(secondLetter)).toBe(70);
    expect(pointsOf(thirdLetter)).toBe(70);
    expect(pointsOf(handledLetter)).toBe(70);
    for (const violation of violations) {
      expect(SAMPLE_WARNING_TYPE_NAMES).toContain(violation.reason);
      expect(violation.resident).toBeGreaterThanOrEqual(
        SAMPLE_VIOLATION_RESIDENTS,
      );
      expect(violationStatus(violation.announcedAt, null, NOW, false)).toBe(
        "escalated",
      );
      expect(violation.day >= PERIOD_START).toBe(true);
    }
  });

  it("calls one resident for tomorrow, gives one SP 1, two all three SPs with the proposal at SP 3, one of them handled, and one SP 1 and SP 2", () => {
    const shown = letters.map((letter) => [
      letter.resident,
      letter.level,
      letter.issue !== null,
      letter.issue?.proposalNote !== "" && letter.issue !== null,
      letter.handling !== null,
    ]);

    expect(shown).toEqual([
      [called, 1, false, false, false],
      [firstLetter, 1, true, false, false],
      [thirdLetter, 1, true, false, false],
      [thirdLetter, 2, true, false, false],
      [thirdLetter, 3, true, true, false],
      [handledLetter, 1, true, false, false],
      [handledLetter, 2, true, false, false],
      [handledLetter, 3, true, true, true],
      [secondLetter, 1, true, false, false],
      [secondLetter, 2, true, false, false],
    ]);
    const [call] = letters;
    expect(call && call.call.day > campusDay(NOW)).toBe(true);
  });

  it("issues every SP after its call was sent, and before now", () => {
    for (const { call, issue } of letters) {
      expect(call.sentAt.getTime()).toBeLessThan(NOW.getTime());
      if (issue === null) continue;
      expect(issue.at.getTime()).toBeGreaterThan(call.sentAt.getTime());
      expect(issue.at.getTime()).toBeLessThan(NOW.getTime());
    }
  });

  it("handles the proposal after its SP 3 was issued, and before now, with a note of 5 letters or more", () => {
    for (const { issue, handling } of letters) {
      if (handling === null) continue;
      expect(handling.at.getTime()).toBeGreaterThan(issue?.at.getTime() ?? 0);
      expect(handling.at.getTime()).toBeLessThan(NOW.getTime());
      expect(handling.note.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("reduces the latest violation of the resident with SP 1 and of one with SP 3, after its appeal time and before now, and none of those called", () => {
    const reduced = violations.filter(
      (violation) => violation.reduction !== null,
    );
    const latestOf = (resident: number) =>
      violations.findLast((violation) => violation.resident === resident);

    expect(reduced).toEqual([latestOf(firstLetter), latestOf(thirdLetter)]);
    for (const violation of reduced) {
      const at = violation.reduction?.at ?? NOW;
      expect(violationStatus(violation.announcedAt, null, at, false)).toBe(
        "escalated",
      );
      expect(at.getTime()).toBeLessThan(NOW.getTime());
      expect(violation.reduction?.reason.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("reduces only after the appeal time, even early in the period where the violations share a day", () => {
    const early = sampleDormWarnings(
      new Date("2026-08-05T03:00:00Z"),
      PERIOD_START,
    );
    for (const violation of early.violations) {
      if (violation.reduction === null) continue;
      expect(
        violationStatus(
          violation.announcedAt,
          null,
          violation.reduction.at,
          false,
        ),
      ).toBe("escalated");
    }
  });

  it("never puts a violation before the running period, even early in it", () => {
    const early = sampleDormWarnings(
      new Date("2026-08-05T03:00:00Z"),
      PERIOD_START,
    );
    for (const violation of early.violations) {
      expect(violation.day >= PERIOD_START).toBe(true);
    }
  });
});
