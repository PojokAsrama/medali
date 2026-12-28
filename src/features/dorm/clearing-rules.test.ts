import { describe, expect, it } from "vitest";
import { type ClearedViolation, clearingStanding } from "./clearing-rules";

const ANNOUNCED = new Date("2026-12-28T15:30:00Z");
const NOW = new Date("2026-12-29T13:00:00Z");

const VIOLATION: ClearedViolation = {
  fromFile: true,
  punishment: "tks",
  announcedAt: ANNOUNCED,
  cancelledAt: null,
  reducedAt: null,
  removedAt: null,
  clearedAt: null,
};

function standing(more: Partial<ClearedViolation> = {}, now = NOW) {
  return clearingStanding({ ...VIOLATION, ...more }, now);
}

describe("clearingStanding", () => {
  it("lets a violation from a file be cleared from its announcement on, however late", () => {
    expect(standing({}, new Date(ANNOUNCED.getTime() - 1))).toBe(
      "not_announced",
    );
    expect(standing({}, ANNOUNCED)).toBe("clearable");
    expect(standing({}, new Date("2027-01-20T00:00:00Z"))).toBe("clearable");
  });

  it("never clears one from the form, nor Klarifikasi ke BAM", () => {
    expect(standing({ fromFile: false })).toBe("not_from_file");
    expect(standing({ punishment: "bam_clarification" })).toBe("not_from_file");
  });

  it("never clears one cleared, reduced, removed or cancelled already", () => {
    expect(standing({ clearedAt: NOW })).toBe("cleared");
    expect(standing({ reducedAt: NOW })).toBe("reduced");
    expect(standing({ removedAt: NOW })).toBe("not_announced");
    expect(standing({ cancelledAt: NOW })).toBe("not_announced");
  });
});
