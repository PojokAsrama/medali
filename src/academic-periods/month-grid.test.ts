import { describe, expect, it } from "vitest";
import {
  daysIn,
  isMonth,
  lastDayOf,
  monthOfDay,
  monthsAfter,
  monthTitle,
  weeksOf,
} from "@/academic-periods/month-grid";

describe("the month of Kalender konseling", () => {
  it("names a month in Bahasa Indonesia", () => {
    expect(monthTitle("2026-12")).toBe("Desember 2026");
    expect(monthTitle("2027-01")).toBe("Januari 2027");
  });

  it("moves a month across the year both ways", () => {
    expect(monthsAfter("2026-12", 1)).toBe("2027-01");
    expect(monthsAfter("2027-01", -1)).toBe("2026-12");
    expect(monthsAfter("2026-03", -14)).toBe("2025-01");
  });

  it("knows the days of a month, Februari of a leap year among them", () => {
    expect(daysIn("2026-02")).toBe(28);
    expect(daysIn("2028-02")).toBe(29);
    expect(lastDayOf("2026-12")).toBe("2026-12-31");
    expect(monthOfDay("2026-12-22")).toBe("2026-12");
  });

  it("takes only a month written as year-month", () => {
    expect(isMonth("2026-12")).toBe(true);
    for (const wrong of [
      "2026-13",
      "2026-00",
      "2026-1",
      "26-12",
      "0099-01",
      "",
    ]) {
      expect(isMonth(wrong)).toBe(false);
    }
  });

  it("lays a month in weeks from Senin to Minggu, blank before and after", () => {
    // 1 December 2026 is a Selasa, and 31 December a Kamis.
    const weeks = weeksOf("2026-12");

    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(weeks[4]).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      null,
      null,
      null,
    ]);
    for (const week of weeks) expect(week).toHaveLength(7);
  });

  it("starts a month that begins on Minggu in the last column", () => {
    // 1 November 2026 is a Minggu.
    expect(weeksOf("2026-11")[0]).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      "2026-11-01",
    ]);
  });
});
