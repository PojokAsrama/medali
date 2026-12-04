import { describe, expect, it } from "vitest";
import { leaveScreensOf } from "./leave-screens";

describe("leaveScreensOf", () => {
  it("gives a resident who is also BAM - BPHK their own part and the staff screen", () => {
    expect(leaveScreensOf(["student", "bam_bphk"])).toEqual({
      staff: true,
      own: true,
      kinds: true,
    });
  });

  it("gives a resident only their own part, and staff only the staff screen", () => {
    expect(leaveScreensOf(["student"])).toEqual({
      staff: false,
      own: true,
      kinds: false,
    });
    expect(leaveScreensOf(["bam_bphk"])).toEqual({
      staff: true,
      own: false,
      kinds: true,
    });
    expect(leaveScreensOf(["dorm_manager"])).toEqual({
      staff: true,
      own: false,
      kinds: true,
    });
  });

  it("gives a resident who is also BAM - KI their own part and the staff screen", () => {
    expect(leaveScreensOf(["student", "bam_compliance"])).toEqual({
      staff: true,
      own: true,
      kinds: true,
    });
  });

  it("gives BAM - Kesehatan the staff screen with no kind choice, as it reads one kind only", () => {
    expect(leaveScreensOf(["bam_health"])).toEqual({
      staff: true,
      own: false,
      kinds: false,
    });
    expect(leaveScreensOf(["bam_health", "bam_compliance"]).kinds).toBe(true);
  });
});
