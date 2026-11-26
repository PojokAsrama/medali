import { describe, expect, it } from "vitest";
import { daysBetween } from "./days-between";

describe("daysBetween", () => {
  it("is 0 from a day to itself", () => {
    expect(daysBetween("2026-11-26", "2026-11-26")).toBe(0);
  });

  it("counts the days to a later day, over a month and a year", () => {
    expect(daysBetween("2026-11-26", "2026-11-27")).toBe(1);
    expect(daysBetween("2026-11-26", "2027-01-01")).toBe(36);
  });

  it("is below 0 to an earlier day", () => {
    expect(daysBetween("2026-11-26", "2026-11-24")).toBe(-2);
  });
});
