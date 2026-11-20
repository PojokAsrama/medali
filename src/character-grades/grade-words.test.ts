import { describe, expect, it } from "vitest";
import {
  fixedGradeLine,
  LIMITED_WORDS,
  limitedLine,
  shownFinal,
  shownOneDecimal,
  shownPart,
} from "./grade-words";

describe("shownPart", () => {
  it("shows a whole score as it is, another with one decimal, and a dash for none", () => {
    expect(shownPart(80)).toBe("80");
    expect(shownPart(87.5)).toBe("87,5");
    expect(shownPart(null)).toBe("-");
  });
});

describe("shownFinal", () => {
  it("shows Nilai akhir with one decimal, or Belum lengkap", () => {
    expect(
      shownFinal({ complete: true, final: 77, letter: "B", passes: true }),
    ).toBe("77,0");
    expect(shownFinal({ complete: false })).toBe("Belum lengkap");
  });
});

describe("shownOneDecimal", () => {
  it("shows one decimal, or a dash for none", () => {
    expect(shownOneDecimal(58.5)).toBe("58,5");
    expect(shownOneDecimal(null)).toBe("-");
  });
});

describe("the words of the limit", () => {
  it("name the badge and say from what Nilai akhir was held", () => {
    expect(LIMITED_WORDS).toBe("Dibatasi 70");
    expect(limitedLine(82.4)).toBe(
      "Dibatasi 70 dari 82,4 karena hukuman disiplin.",
    );
  });
});

describe("fixedGradeLine", () => {
  it("names the period and the day of closing on campus, and says it changes no more", () => {
    // 23.30 on 2 February in UTC is already 3 February on campus.
    const closedAt = new Date("2026-02-02T23:30:00Z");

    expect(fixedGradeLine("Ganjil 2025/2026", closedAt)).toBe(
      "Nilai semester Ganjil 2025/2026, ditetapkan 3 Feb 2026. Tidak berubah lagi.",
    );
  });

  it("says diunggah for the grades of an upload, with its day on campus", () => {
    const uploadedAt = new Date("2026-02-02T23:30:00Z");

    expect(fixedGradeLine("Ganjil 2024/2025", uploadedAt, true)).toBe(
      "Nilai semester Ganjil 2024/2025, diunggah 3 Feb 2026. Tidak berubah lagi.",
    );
  });
});
