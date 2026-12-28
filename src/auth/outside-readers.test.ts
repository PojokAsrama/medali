import { describe, expect, it } from "vitest";
import {
  mayRead,
  OUTSIDE_READER_IDS,
  OUTSIDE_READERS,
  OUTSIDE_READS,
} from "./outside-readers";

describe("what an app outside MEDALI may read", () => {
  it("is approved leave and the health status for the BAM web, and no other app", () => {
    expect(OUTSIDE_READER_IDS).toEqual(["bam_web"]);
    expect(OUTSIDE_READERS.bam_web.reads).toEqual([
      "read_approved_dorm_leave",
      "read_dorm_health_status",
    ]);
  });

  it.each(OUTSIDE_READS)("allows %s only when it is listed", (read) => {
    expect(mayRead([read], read)).toBe(true);
    expect(mayRead([], read)).toBe(false);
  });
});
