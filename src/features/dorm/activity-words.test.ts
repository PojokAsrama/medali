import { describe, expect, it } from "vitest";
import { ACTIVITY_CATEGORIES, AUDIENCES } from "./activity-ids";
import {
  audienceWords,
  CATEGORY_WORDS,
  dayWords,
  hoursWords,
  organiserLine,
  pesertaWords,
  placeWords,
  repeatWords,
  savedWords,
  validityWords,
} from "./activity-words";

describe("the words of a dorm activity", () => {
  it("name the eight Kategori in the order the form offers them", () => {
    const words = ACTIVITY_CATEGORIES.map(
      (category) => CATEGORY_WORDS[category],
    );

    expect(words).toEqual([
      "Apel",
      "Ibadah",
      "Olahraga",
      "Kebersihan",
      "Pembinaan karakter",
      "Belajar bersama",
      "Kesenian dan budaya",
      "Lainnya",
    ]);
  });

  it("name the Peserta of an activity the floor commanders fill as the Muslim residents of Dana Rakca and Cipta Bakti, whatever it says", () => {
    expect(pesertaWords({ audience: "all", byFloorCommanders: true })).toBe(
      "Penghuni muslim Dana Rakca dan Cipta Bakti",
    );
    expect(pesertaWords({ audience: "men", byFloorCommanders: false })).toBe(
      "Penghuni putra",
    );
  });

  it("name every Peserta: all, the men, the women, each dorm and the two dorms", () => {
    expect(AUDIENCES.map(audienceWords)).toEqual([
      "Semua penghuni",
      "Penghuni putra",
      "Penghuni putri",
      "Asrama Wismantara Putra",
      "Asrama Wismantara Putri",
      "Asrama Dana Rakca",
      "Asrama Cipta Bakti",
      "Asrama Dana Rakca dan Cipta Bakti",
    ]);
  });
});

describe("repeatWords", () => {
  it.each([
    [{ pattern: "daily", weekdays: [], monthDay: null }, "Setiap hari"],
    [{ pattern: "weekly", weekdays: [3], monthDay: null }, "Setiap Rabu"],
    [
      { pattern: "weekly", weekdays: [0, 6], monthDay: null },
      "Setiap Minggu, Sabtu",
    ],
    [{ pattern: "monthly", weekdays: [], monthDay: 28 }, "Setiap tanggal 28"],
    [{ pattern: "once", weekdays: [], monthDay: null }, ""],
  ] as const)("says %j as %j", (repeat, words) => {
    expect(repeatWords({ ...repeat, weekdays: [...repeat.weekdays] })).toBe(
      words,
    );
  });
});

describe("savedWords", () => {
  it("names the activity, how it repeats and who takes part", () => {
    const saved = {
      name: "Apel pagi",
      pattern: "weekly" as const,
      weekdays: [1, 3],
      monthDay: null,
      audience: "women" as const,
    };

    expect(savedWords(saved)).toBe(
      'Kegiatan "Apel pagi" disimpan (setiap senin, rabu) untuk penghuni putri.',
    );
  });

  it("leaves out how a one-off activity repeats", () => {
    const saved = {
      name: "Malam keakraban",
      pattern: "once" as const,
      weekdays: [],
      monthDay: null,
      audience: "all" as const,
    };

    expect(savedWords(saved)).toBe(
      'Kegiatan "Malam keakraban" disimpan untuk semua penghuni.',
    );
  });
});

describe("the lines of a list", () => {
  it("show the hours with a dash between them", () => {
    expect(hoursWords("05:30", "06:15")).toBe("05:30–06:15");
  });

  it("show Berlaku to its last day, or seterusnya without one", () => {
    expect(validityWords("2026-08-01", null)).toBe("1 Agu 2026 – seterusnya");
    expect(validityWords("2026-08-01", "2026-12-31")).toBe(
      "1 Agu 2026 – 31 Des 2026",
    );
  });

  it("show a day with its day of the week", () => {
    expect(dayWords("2026-10-14")).toBe("Rabu, 14 Okt 2026");
    expect(dayWords("2026-10-18")).toBe("Minggu, 18 Okt 2026");
  });

  it("show a line for an activity without a place", () => {
    expect(placeWords("")).toBe("-");
    expect(placeWords("Aula uji")).toBe("Aula uji");
  });

  it("show the penanggung jawab in full, with a name only when one was given", () => {
    expect(organiserLine("bam", "")).toBe("Badan Asrama Mahasiswa");
    expect(organiserLine("coach", "Tim Uji")).toBe("Pelatih · Tim Uji");
  });
});
