import { describe, expect, it } from "vitest";
import { STARTING_SCHEME } from "@/character-grades/scheme-ids";
import { TOO_MANY_CELLS } from "@/files/titled-rows";
import {
  type HistoricalFileRows,
  type HistoricalStudent,
  historicalFileRows,
  historicalNims,
  PART_NOT_VALID,
  readHistoricalFile,
  SIKU_NOT_VALID,
  UNKNOWN_NIM,
} from "./historical-file";
import {
  HISTORICAL_MAX_ROWS,
  historicalTemplateCsv,
} from "./historical-file-columns";

const TITLES = "nim,kehadiran,pengasuhan,siku,skpm";

const STUDENTS = new Map<string, HistoricalStudent>([
  ["4121230001", { id: "a", name: "Ani" }],
  ["4121230002", { id: "b", name: "Budi" }],
  ["4121239999", { id: "t", name: "Templat" }],
]);

function read(...lines: string[]): HistoricalFileRows {
  const result = readHistoricalFile(lines.join("\n"));
  if (!result.ok) throw new Error(result.error);
  return historicalFileRows(result.value, STUDENTS, STARTING_SCHEME);
}

function reasonFor(line: string): string | undefined {
  return read(TITLES, line).skipped[0]?.reason;
}

describe("readHistoricalFile and historicalFileRows", () => {
  it("reads the template: its example row is ready with Nilai akhir and Huruf by the scheme", () => {
    const result = readHistoricalFile(historicalTemplateCsv());
    if (!result.ok) throw new Error(result.error);

    expect(historicalFileRows(result.value, STUDENTS, STARTING_SCHEME)).toEqual(
      {
        ready: [
          {
            row: 2,
            studentId: "t",
            nim: "4121239999",
            name: "Templat",
            parts: { attendance: 85.5, mentoring: 80, siku: 70, skpm: 75 },
            grade: { complete: true, final: 77.6, letter: "B", passes: true },
          },
        ],
        skipped: [],
        duplicates: 0,
      },
    );
  });

  it("works out Nilai akhir with the weights and letters of the scheme it is given", () => {
    const scheme = {
      weights: { attendance: 40, mentoring: 20, siku: 20, skpm: 20 },
      lowerLimits: { A: 90, B: 80, C: 70, D: 60 },
      passLetter: "A" as const,
    };
    const result = readHistoricalFile(`${TITLES}\n4121230001,100,50,60,70`);
    if (!result.ok) throw new Error(result.error);

    expect(historicalFileRows(result.value, STUDENTS, scheme).ready[0]).toEqual(
      expect.objectContaining({
        grade: { complete: true, final: 76, letter: "C", passes: false },
      }),
    );
  });

  it("keeps the file's values as given, with no limit of 70", () => {
    expect(read(TITLES, "4121230001,100,100,100,100").ready[0]?.grade).toEqual({
      complete: true,
      final: 100,
      letter: "A",
      passes: true,
    });
  });

  it("takes a comma or a dot as the decimal mark", () => {
    const row = read(TITLES, '4121230001,"90,5",80.5,70,"0,1"').ready[0];

    expect(row?.parts).toEqual({
      attendance: 90.5,
      mentoring: 80.5,
      siku: 70,
      skpm: 0.1,
    });
  });

  it("reads the columns by their titles, in any order and case", () => {
    const row = read(
      "SKPM,Siku,nim,Pengasuhan,Kehadiran",
      "75,70,4121230001,80,90",
    ).ready[0];

    expect(row?.parts).toEqual({
      attendance: 90,
      mentoring: 80,
      siku: 70,
      skpm: 75,
    });
  });

  it("reads a file without titles in the order of the template", () => {
    expect(read("4121230001,90,80,70,75").ready[0]?.row).toBe(1);
  });

  it("makes a row with an empty kehadiran, pengasuhan or skpm ready as Belum lengkap", () => {
    const rows = read(
      TITLES,
      "4121230001,,80,70,75",
      "4121230002,90,,70,",
    ).ready;

    expect(rows.map((row) => row.grade)).toEqual([
      { complete: false },
      { complete: false },
    ]);
    expect(rows[1]?.parts).toEqual({
      attendance: 90,
      mentoring: null,
      siku: 70,
      skpm: null,
    });
  });

  it("skips a NIM that is not in the student data", () => {
    expect(reasonFor("4121230404,90,80,70,75")).toBe(UNKNOWN_NIM);
    expect(reasonFor(",90,80,70,75")).toBe(UNKNOWN_NIM);
  });

  it("skips a part outside 0–100, with more than one decimal, or not a number", () => {
    for (const part of ["101", "-1", "90,55", "90.55", "abc", "1e2", "080"]) {
      expect(reasonFor(`4121230001,"${part}",80,70,75`)).toBe(PART_NOT_VALID);
      expect(reasonFor(`4121230001,90,"${part}",70,75`)).toBe(PART_NOT_VALID);
      expect(reasonFor(`4121230001,90,80,70,"${part}"`)).toBe(PART_NOT_VALID);
    }
    expect(reasonFor("4121230001,100,0,70,100")).toBeUndefined();
  });

  it("skips a SIKU that is empty, not whole, or outside 0–100", () => {
    for (const siku of ["", "70,5", "70.5", "101", "-1", "abc"]) {
      expect(reasonFor(`4121230001,90,80,"${siku}",75`)).toBe(SIKU_NOT_VALID);
    }
    expect(reasonFor("4121230001,90,80,0,75")).toBeUndefined();
    expect(reasonFor("4121230001,90,80,100,75")).toBeUndefined();
  });

  it("skips a row with a cell beyond the columns, as an unquoted decimal comma makes", () => {
    expect(reasonFor("4121230001,90,5,80,70,75")).toBe(TOO_MANY_CELLS);
  });

  it("gives each skipped row its number, its NIM cut short, and why", () => {
    expect(
      read(TITLES, "4121230001,90,80,70,75", "x".repeat(40)).skipped,
    ).toEqual([{ row: 3, nim: "x".repeat(20), reason: UNKNOWN_NIM }]);
  });

  it("uses the last row of a student in the file twice, and counts the others", () => {
    const rows = read(
      TITLES,
      "4121230001,90,80,70,75",
      "4121230002,90,80,70,75",
      "4121230001,60,60,60,60",
    );

    expect(rows.ready.map((row) => [row.nim, row.row])).toEqual([
      ["4121230001", 4],
      ["4121230002", 3],
    ]);
    expect(rows.duplicates).toBe(1);
  });

  it("uses the last row of a student even when it is skipped, dropping the earlier ready one", () => {
    const rows = read(
      TITLES,
      "4121230001,90,80,70,75",
      "4121230002,90,80,70,75",
      "4121230001,85,80,70.5,75",
    );

    expect(rows.ready.map((row) => row.nim)).toEqual(["4121230002"]);
    expect(rows.skipped).toEqual([
      { row: 4, nim: "4121230001", reason: SIKU_NOT_VALID },
    ]);
    expect(rows.duplicates).toBe(1);
  });

  it("refuses a file that lacks a column, saying which", () => {
    expect(
      readHistoricalFile("nim,kehadiran,pengasuhan,skpm\n1,2,3,4"),
    ).toEqual({
      ok: false,
      error: "Kolom tidak ditemukan: siku. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses an empty file", () => {
    expect(readHistoricalFile(`${TITLES}\n`)).toEqual({
      ok: false,
      error:
        "Berkas tidak berisi baris mahasiswa. Isi berkas sesuai templat, lalu unggah lagi.",
    });
  });

  it("reads 2,000 rows and refuses one row more", () => {
    const rows = Array.from(
      { length: HISTORICAL_MAX_ROWS + 1 },
      (_, at) => `${4121230000 + at},90,80,70,75`,
    );

    const full = readHistoricalFile(
      [TITLES, ...rows.slice(0, HISTORICAL_MAX_ROWS)].join("\n"),
    );
    const over = readHistoricalFile([TITLES, ...rows].join("\n"));

    expect(full.ok && full.value).toHaveLength(2000);
    expect(over).toEqual({
      ok: false,
      error:
        "Berkas berisi 2.001 baris mahasiswa, paling banyak 2.000. Satu berkas memuat seluruh nilai satu periode, jadi kurangi baris yang tidak perlu, lalu unggah lagi.",
    });
  });
});

describe("historicalNims", () => {
  it("gives each NIM the rows name once, and no empty one", () => {
    const result = readHistoricalFile(
      `${TITLES}\n4121230001,1,1,1,1\n,1,1,1,1\n4121230001,2,2,2,2`,
    );
    if (!result.ok) throw new Error(result.error);

    expect(historicalNims(result.value)).toEqual(["4121230001"]);
  });
});
