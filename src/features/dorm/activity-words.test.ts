import { describe, expect, it } from "vitest";
import { RELIGIONS } from "@/religions";
import { ACTIVITY_CATEGORIES, AUDIENCES } from "./activity-ids";
import {
  audienceWords,
  CATEGORY_WORDS,
  dayWords,
  erasedWords,
  eraseQuestion,
  hoursWords,
  organiserLine,
  pesertaWords,
  placeWords,
  religionsWords,
  repeatWords,
  routineHoursWords,
  savedWords,
  studyProgramsWords,
  validityWords,
} from "./activity-words";

/** The Peserta of an activity for every resident, of every religion and program. */
const ALL = {
  audience: "all",
  religions: [],
  studyProgramNames: [],
  byFloorCommanders: false,
} as const;

describe("the words of a dorm activity", () => {
  it("name the nine Kategori in the order the form offers them", () => {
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
      "Makan",
      "Lainnya",
    ]);
  });

  it("name the Peserta of an activity the floor commanders fill as Dana Rakca and Cipta Bakti, whatever it says, with its religions", () => {
    expect(pesertaWords({ ...ALL, byFloorCommanders: true })).toBe(
      "Asrama Dana Rakca dan Cipta Bakti",
    );
    expect(
      pesertaWords({ ...ALL, religions: ["islam"], byFloorCommanders: true }),
    ).toBe("Asrama Dana Rakca dan Cipta Bakti · Islam");
    expect(pesertaWords({ ...ALL, audience: "men" })).toBe("Penghuni putra");
  });

  it("name the religions and study programs of the Peserta briefly, when they are not all", () => {
    expect(
      pesertaWords({
        ...ALL,
        audience: "dana_rakca_and_cipta_bakti",
        religions: ["islam"],
      }),
    ).toBe("Asrama Dana Rakca dan Cipta Bakti · Islam");
    expect(pesertaWords({ ...ALL, studyProgramNames: ["D3 Pajak"] })).toBe(
      "Semua penghuni · D3 Pajak",
    );
    expect(
      pesertaWords({
        ...ALL,
        religions: ["protestant", "catholic"],
        studyProgramNames: ["D3 Pajak", "D4 Akuntansi"],
      }),
    ).toBe(
      "Semua penghuni · Kristen Protestan, Katolik · D3 Pajak, D4 Akuntansi",
    );
  });

  it("ask before Hapus beserta riwayat with the name and the counted dates, as the spec says", () => {
    expect(eraseQuestion("Sholat Dhuhur berjamaah", 3)).toBe(
      "Hapus Sholat Dhuhur berjamaah beserta 3 hari presensinya? Tidak dapat dikembalikan.",
    );
    expect(
      erasedWords({ name: "Sholat Dhuhur berjamaah", countedDays: 3 }),
    ).toBe(
      'Kegiatan "Sholat Dhuhur berjamaah" dihapus beserta 3 hari presensinya.',
    );
  });

  it("name every choice of Agama peserta and Prodi peserta, or all of them", () => {
    expect(religionsWords([])).toBe("Semua agama");
    expect(religionsWords([...RELIGIONS])).toBe(
      "Islam, Kristen Protestan, Katolik, Hindu, Buddha, Konghucu",
    );
    expect(studyProgramsWords([])).toBe("Semua prodi");
    expect(studyProgramsWords(["D3 Pajak", "D4 Akuntansi"])).toBe(
      "D3 Pajak, D4 Akuntansi",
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

describe("routineHoursWords", () => {
  it("gives the hours alone for an activity without other hours", () => {
    expect(
      routineHoursWords({
        startTime: "05:30",
        endTime: "06:15",
        otherHours: [],
      }),
    ).toBe("05:30–06:15");
  });

  it("adds each row of other hours, its days from Senin to Minggu", () => {
    expect(
      routineHoursWords({
        startTime: "05:00",
        endTime: "06:00",
        otherHours: [
          { weekdays: [0, 6], startTime: "07:30", endTime: "08:30" },
          { weekdays: [5], startTime: "04:30", endTime: "05:30" },
        ],
      }),
    ).toBe("05:00–06:00 · Sab, Min 07:30–08:30 · Jum 04:30–05:30");
  });
});
