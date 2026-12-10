import { describe, expect, it } from "vitest";
import {
  clockWords,
  DEFAULT_PROOF_HOURS,
  parseProofHours,
  proofHoursSummary,
  proofHoursWords,
} from "./cleaning-proof-hours";

const SENT = { opensAt: "05:00", onTimeUntil: "06:00", closesAt: "09:00" };

describe("parseProofHours", () => {
  it("takes three times of one day in order, typed with a dot or a colon", () => {
    expect(
      parseProofHours({
        opensAt: " 04.30 ",
        onTimeUntil: "05:15",
        closesAt: "07.00",
      }),
    ).toEqual({
      ok: true,
      value: { opensAt: "04:30", onTimeUntil: "05:15", closesAt: "07:00" },
    });
  });

  it("lets batas tepat waktu be tutup itself", () => {
    expect(parseProofHours({ ...SENT, onTimeUntil: "09:00" }).ok).toBe(true);
  });

  it.each([
    ["opensAt", "", "Isi jam buka, misalnya 05.00."],
    ["onTimeUntil", "6", "Isi batas tepat waktu, misalnya 05.00."],
    ["closesAt", "24:00", "Isi jam tutup, misalnya 05.00."],
  ] as const)("refuses %s of %j", (field, time, error) => {
    expect(parseProofHours({ ...SENT, [field]: time })).toEqual({
      ok: false,
      error,
    });
  });

  it("refuses batas tepat waktu at or before buka", () => {
    for (const onTimeUntil of ["05:00", "04:59"]) {
      expect(parseProofHours({ ...SENT, onTimeUntil })).toEqual({
        ok: false,
        error: "Batas tepat waktu harus setelah jam buka.",
      });
    }
  });

  it("refuses tutup before batas tepat waktu", () => {
    expect(parseProofHours({ ...SENT, closesAt: "05:59" })).toEqual({
      ok: false,
      error: "Jam tutup tidak boleh sebelum batas tepat waktu.",
    });
  });
});

describe("the words of the hours", () => {
  it("show a time as HH.MM, also as the database keeps it", () => {
    expect(clockWords("05:00")).toBe("05.00");
    expect(clockWords("07:30:00")).toBe("07.30");
  });

  it("say on the card of a resident when sending opens, closes and is on time", () => {
    expect(proofHoursWords(DEFAULT_PROOF_HOURS)).toBe(
      "Dibuka pukul 05.00 sampai 09.00 WIB; tepat waktu bila foto sesudah terkirim paling lambat pukul 06.00 WIB.",
    );
  });

  it("list the hours of a dorm in Jam kirim bukti", () => {
    expect(proofHoursSummary(DEFAULT_PROOF_HOURS)).toBe(
      "buka 05.00, tepat waktu sampai 06.00, tutup 09.00 WIB",
    );
  });
});
