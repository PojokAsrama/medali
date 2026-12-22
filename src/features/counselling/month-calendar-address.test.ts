import { describe, expect, it } from "vitest";
import {
  calendarMonthAddress,
  readCalendarMonth,
} from "./month-calendar-address";

describe("the month in the address of the tab Kalender", () => {
  it("names the month, and reads it back", () => {
    expect(calendarMonthAddress("2027-01")).toBe(
      "/konseling/kalender?bulan=2027-01",
    );
    expect(readCalendarMonth({ bulan: "2027-01" })).toBe("2027-01");
  });

  it("leaves out the running month", () => {
    expect(calendarMonthAddress(null)).toBe("/konseling/kalender");
    expect(readCalendarMonth({})).toBeNull();
    expect(readCalendarMonth({ bulan: "" })).toBeNull();
  });
});
