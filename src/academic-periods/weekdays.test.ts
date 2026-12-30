import { describe, expect, it } from "vitest";
import { isWeekday, mondayOf, weekdayFrom } from "./weekdays";

describe("mondayOf", () => {
  it("is the same Senin from Senin to Minggu", () => {
    for (const day of ["2026-11-30", "2026-12-03", "2026-12-06"]) {
      expect(mondayOf(day)).toBe("2026-11-30");
    }
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
  });
});

describe("isWeekday", () => {
  it("is true for Senin to Jumat", () => {
    for (const day of ["2026-10-19", "2026-10-21", "2026-10-23"]) {
      expect(isWeekday(day)).toBe(true);
    }
  });

  it("is false for Sabtu and Minggu", () => {
    expect(isWeekday("2026-10-24")).toBe(false);
    expect(isWeekday("2026-10-25")).toBe(false);
  });
});

describe("weekdayFrom", () => {
  it("keeps a day of Senin to Jumat", () => {
    expect(weekdayFrom("2026-10-23")).toBe("2026-10-23");
  });

  it("moves Sabtu and Minggu to the Senin after", () => {
    expect(weekdayFrom("2026-10-24")).toBe("2026-10-26");
    expect(weekdayFrom("2026-10-25")).toBe("2026-10-26");
  });
});
