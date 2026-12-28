import { describe, expect, it } from "vitest";
import type { Participant } from "./count-view";
import { floorReportText, missingWords, recapReportText } from "./floor-report";

function resident(id: string, room: string): Participant {
  return {
    id,
    name: `Penghuni ${id}`,
    nim: `99${id}`,
    dorm: "dana_rakca",
    room,
  };
}

// 22.05 on campus on Monday 12 October 2026.
const MAKER = {
  name: "Komandan Uji",
  coordinatorOf: null,
  moment: new Date("2026-10-12T15:05:00Z"),
};

describe("missingWords", () => {
  it("writes Haid and Mandi wajib as Izin, also with sick leave", () => {
    for (const choice of ["menstruation", "ghusl", "excused"] as const) {
      expect(missingWords(choice, undefined)).toBe("Izin");
      expect(missingWords(choice, "sick")).toBe("Izin");
    }
  });

  it("says Sakit or Izin by approved leave, and Tidak hadir without", () => {
    expect(missingWords("absent", "sick")).toBe("Sakit");
    expect(missingWords("absent", "leave")).toBe("Izin");
    expect(missingWords(undefined, undefined)).toBe("Tidak hadir");
  });
});

describe("floorReportText", () => {
  const residents = [
    resident("a", "302"),
    resident("b", "301"),
    resident("c", "303"),
    resident("d", "304"),
  ];

  it("writes the numbers, Telat among Hadir, and who is missing by room", () => {
    const choices = {
      a: "ghusl",
      b: "absent",
      c: "late",
      d: "present",
    } as const;
    const text = floorReportText(
      "Apel Malam",
      MAKER,
      3,
      { residents, choices },
      new Map([["b", "sick"]]),
    );
    expect(text).toBe(
      [
        "Laporan Apel Malam",
        "Senin, 12 Oktober 2026, 22.05 WIB",
        "",
        "Izin lapor, saya Komandan Uji, Komandan Lantai 3",
        "Jumlah: 4",
        "Kurang: 2",
        "Hadir: 2",
        "Telat (1)",
        "Keterangan:",
        "1. Penghuni b - Sakit",
        "2. Penghuni a - Izin",
      ].join("\n"),
    );
    expect(text).not.toMatch(/Haid|Mandi/);
  });

  it("says nihil with nobody missing, and writes Kordum as Koordinator Umum", () => {
    const text = floorReportText(
      "Apel Malam",
      { ...MAKER, coordinatorOf: "cipta_bakti" },
      3,
      { residents: [resident("a", "302")], choices: { a: "present" } },
      new Map(),
    );
    expect(text).toContain(
      "Izin lapor, saya Komandan Uji, Koordinator Umum Cipta Bakti",
    );
    expect(text).toContain("Keterangan: nihil");
    expect(text).not.toContain("Telat");
  });
});

describe("recapReportText", () => {
  const filled = {
    residents: [resident("a", "202"), resident("b", "203")],
    choices: { a: "late", b: "menstruation" },
  } as const;
  const floors = [
    { floor: 2, reported: { ...filled, residents: [...filled.residents] } },
    { floor: 3, reported: null },
  ];

  it("gives a line per floor, each dorm's total and the asrama's", () => {
    const text = recapReportText("Apel Malam", MAKER, [
      { dorm: "dana_rakca", floors },
      { dorm: "cipta_bakti", floors },
    ]);
    expect(text).toContain(
      "Lantai 2: Jumlah 2, Kurang 1, Hadir 1, Telat (1)\nLantai 3: Belum diisi",
    );
    expect(text).toContain(
      "Total Dana Rakca: Jumlah 2, Kurang 1, Hadir 1, Telat (1) (1 lantai belum diisi)",
    );
    expect(text).toContain(
      "Total asrama: Jumlah 4, Kurang 2, Hadir 2, Telat (2) (2 lantai belum diisi)",
    );
    expect(text).not.toMatch(/Haid|Mandi/);
  });

  it("has no total of the asrama for one dorm", () => {
    const text = recapReportText(
      "Apel Malam",
      { ...MAKER, coordinatorOf: "dana_rakca" },
      [{ dorm: "dana_rakca", floors }],
    );
    expect(text).toContain("Koordinator Umum Dana Rakca");
    expect(text).not.toContain("Total asrama");
  });
});
