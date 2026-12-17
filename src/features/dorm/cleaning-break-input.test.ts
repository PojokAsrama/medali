import { describe, expect, it } from "vitest";
import {
  breakDaysAfter,
  breakDaysWords,
  parseBreak,
} from "./cleaning-break-input";

const TODAY = "2026-12-20";
const SENT = {
  dorm: "dana_rakca",
  startsOn: "2026-12-24",
  endsOn: "2027-01-02",
  reason: " Libur Natal ",
};

function errorOf(changed: Partial<typeof SENT>): string | null {
  const parsed = parseBreak({ ...SENT, ...changed }, TODAY);
  return parsed.ok ? null : parsed.error;
}

describe("parseBreak", () => {
  it("takes a dorm with its first and last day and a reason, also one day from today", () => {
    expect(parseBreak(SENT, TODAY)).toEqual({
      ok: true,
      value: { ...SENT, reason: "Libur Natal" },
    });
    expect(errorOf({ startsOn: TODAY, endsOn: TODAY })).toBeNull();
  });

  it("refuses a dorm that is not one and days that are not real", () => {
    expect(errorOf({ dorm: "semua" })).toBe("Pilih asrama.");
    for (const days of [{ startsOn: "" }, { endsOn: "2026-02-30" }]) {
      expect(errorOf(days)).toBe("Isi tanggal mulai dan selesai libur.");
    }
  });

  it("refuses a day gone by, an end before the start and more than a year", () => {
    expect(errorOf({ startsOn: "2026-12-19" })).toBe(
      "Libur paling awal mulai hari ini.",
    );
    expect(errorOf({ endsOn: "2026-12-23" })).toBe(
      "Tanggal selesai tidak boleh sebelum tanggal mulai.",
    );
    expect(errorOf({ endsOn: "2027-12-24" })).toBeNull();
    expect(errorOf({ endsOn: "2027-12-25" })).toBe(
      "Libur paling lama 366 hari.",
    );
  });

  it.each(["", "ab", "x".repeat(101)])("refuses the reason %j", (reason) => {
    expect(errorOf({ reason })).toBe("Tulis alasan libur, 3 sampai 100 huruf.");
  });
});

describe("breakDaysAfter", () => {
  const days = { startsOn: "2026-12-30", endsOn: "2027-01-01" };

  it("has every day of it after a day, over the end of a year", () => {
    expect(breakDaysAfter(days, "2026-12-01")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
    ]);
    expect(breakDaysAfter(days, "2026-12-30")).toEqual([
      "2026-12-31",
      "2027-01-01",
    ]);
    expect(breakDaysAfter(days, "2027-01-01")).toEqual([]);
  });
});

describe("breakDaysWords", () => {
  it("names one day once, and more as first and last", () => {
    expect(breakDaysWords({ startsOn: TODAY, endsOn: TODAY })).not.toContain(
      "sampai",
    );
    expect(breakDaysWords(SENT)).toMatch(/24 .*2026 sampai .*2 .*2027/);
  });
});
