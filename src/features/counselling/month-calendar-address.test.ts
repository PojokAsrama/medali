import { describe, expect, it } from "vitest";
import {
  calendarMonthAddress,
  markAddress,
  readAskedSchedule,
  readCalendarMonth,
  wholeListAddress,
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

describe("the request a mark of the calendar asks for", () => {
  const ID = "00000000-0000-4000-8000-000000000701";

  it("keeps the month and scrolls to Jadwal konseling, and reads the request back", () => {
    const address = markAddress("2026-12", ID);

    expect(address).toBe(
      `/konseling/kalender?bulan=2026-12&jadwal=${ID}#jadwal-konseling`,
    );
    const search = new URLSearchParams(address.split("?")[1]?.split("#")[0]);
    expect(readAskedSchedule({ jadwal: search.get("jadwal") ?? "" })).toBe(ID);
  });

  it("asks for none when the address names none", () => {
    expect(readAskedSchedule({})).toBeNull();
    expect(readAskedSchedule({ jadwal: "" })).toBeNull();
  });

  it("goes back to the whole list with the month kept", () => {
    expect(wholeListAddress("2027-01")).toBe(
      "/konseling/kalender?bulan=2027-01#jadwal-konseling",
    );
  });
});
