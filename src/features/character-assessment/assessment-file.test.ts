import { describe, expect, it } from "vitest";
import { SCORE_NOT_VALID } from "@/decimal-score";
import { MAX_FILE_ROWS } from "@/files/csv-file";
import { TOO_MANY_CELLS } from "@/files/titled-rows";
import {
  type AssessmentFileRows,
  assessmentFileRows,
  type FileStudent,
  fileNims,
  NOT_ACTIVE,
  readAssessmentFile,
  SCORE_ABOVE_LIMIT,
  scoreOf,
  UNKNOWN_NIM,
} from "./assessment-file";
import { assessmentTemplateCsv } from "./assessment-file-columns";

const TITLES = "nim,mandiri,empati,disiplin,adaptif,loyal,integritas";

const STUDENTS = new Map<string, FileStudent>([
  ["4121230001", { id: "a", name: "Ani", active: true, limited: false }],
  ["4121230002", { id: "b", name: "Budi", active: true, limited: false }],
  ["4121230003", { id: "c", name: "Cuti", active: false, limited: false }],
  ["4121239999", { id: "t", name: "Templat", active: true, limited: false }],
  ["4121230004", { id: "d", name: "Dina", active: true, limited: true }],
]);

const SILVER = { M: 80, E: 78, D: 84, A: 72, L: 82, I: 86 };

function read(...lines: string[]): AssessmentFileRows {
  const result = readAssessmentFile(lines.join("\n"));
  if (!result.ok) throw new Error(result.error);
  return assessmentFileRows(result.value, STUDENTS);
}

function reasonFor(line: string): string | undefined {
  return read(TITLES, line).skipped[0]?.reason;
}

describe("readAssessmentFile and assessmentFileRows", () => {
  it("reads the template: its example row is ready", () => {
    const result = readAssessmentFile(assessmentTemplateCsv());
    if (!result.ok) throw new Error(result.error);

    expect(assessmentFileRows(result.value, STUDENTS)).toEqual({
      ready: [
        {
          row: 2,
          studentId: "t",
          nim: "4121239999",
          name: "Templat",
          scores: SILVER,
        },
      ],
      skipped: [],
      duplicates: 0,
    });
  });

  it("reads the columns by their titles, in any order and case", () => {
    const rows = read(
      "Integritas,LOYAL,adaptif,disiplin,empati,mandiri,nim",
      "86,82,72,84,78,80,4121230001",
    );

    expect(rows.ready[0]?.scores).toEqual(SILVER);
  });

  it("reads a file without titles in the order of the template", () => {
    const rows = read("4121230001,80,78,84,72,82,86");

    expect(rows.ready).toEqual([
      {
        row: 1,
        studentId: "a",
        nim: "4121230001",
        name: "Ani",
        scores: SILVER,
      },
    ]);
  });

  it("refuses a file that lacks a column, saying which", () => {
    const result = readAssessmentFile(
      "nim,mandiri,empati,disiplin,adaptif,loyal\n4121230001,80,78,84,72,82",
    );

    expect(result).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: integritas. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses an empty file and one with too many rows", () => {
    expect(readAssessmentFile(`${TITLES}\n`)).toEqual({
      ok: false,
      error:
        "Berkas tidak berisi baris mahasiswa. Isi berkas sesuai templat, lalu unggah lagi.",
    });
    const many = Array.from(
      { length: MAX_FILE_ROWS + 1 },
      () => "4121230001,80,80,80,80,80,80",
    );
    expect(readAssessmentFile([TITLES, ...many].join("\n"))).toEqual({
      ok: false,
      error:
        "Berkas berisi 1.001 baris mahasiswa, paling banyak 1.000. Bagi menjadi beberapa berkas, lalu unggah satu per satu.",
    });
  });

  it("skips a NIM that is not in the data, and a student who is not Aktif", () => {
    expect(reasonFor("4121230099,80,78,84,72,82,86")).toBe(UNKNOWN_NIM);
    expect(reasonFor(",80,78,84,72,82,86")).toBe(UNKNOWN_NIM);
    expect(reasonFor("4121230003,80,78,84,72,82,86")).toBe(NOT_ACTIVE);
  });

  it.each([
    ["below 0", "4121230001,-1,78,84,72,82,86"],
    ["with three decimals", "4121230001,85.255,78,84,72,82,86"],
    ["above 100", "4121230001,80,78,84,72,82,101"],
    ["empty", "4121230001,80,,84,72,82,86"],
    ["a word", "4121230001,80,78,baik,72,82,86"],
    ["negative", "4121230001,80,78,84,-72,82,86"],
  ])("skips a row with a score %s", (_, line) => {
    expect(reasonFor(line)).toBe(SCORE_NOT_VALID);
  });

  it("takes scores from 0 to 100 with up to two decimals, after a dot or a quoted comma", () => {
    const rows = read(TITLES, '4121230001,0,"85,25",72.5,100,64.99,"80,00"');
    expect(rows.skipped).toEqual([]);
    expect(rows.ready.map((row) => row.scores)).toEqual([
      { M: 0, E: 85.25, D: 72.5, A: 100, L: 64.99, I: 80 },
    ]);
  });

  it("skips a row with more cells than its columns, as an unquoted decimal comma makes, rather than save a wrong score", () => {
    expect(reasonFor("4121230001,85,25,78,84,72,82,86")).toBe(TOO_MANY_CELLS);
  });

  it("skips a row with a score above 70 for a student under a Ringan or Sedang penalty, and takes one of 70 at most", () => {
    expect(SCORE_ABOVE_LIMIT).toBe(
      "Skor di atas 70 untuk mahasiswa dalam hukuman disiplin",
    );
    expect(reasonFor("4121230004,70,70,70,70,70,71")).toBe(SCORE_ABOVE_LIMIT);
    expect(reasonFor("4121230004,70,70,70,70,70,70.01")).toBe(
      SCORE_ABOVE_LIMIT,
    );
    expect(reasonFor("4121230004,70,70,70,70,70,101")).toBe(SCORE_NOT_VALID);
    const rows = read(TITLES, "4121230004,70,55,70,40,62,70.00");
    expect(rows.ready.map((row) => row.scores)).toEqual([
      { M: 70, E: 55, D: 70, A: 40, L: 62, I: 70 },
    ]);
    expect(read(TITLES, "4121230001,80,78,84,72,82,86").ready).toHaveLength(1);
  });

  it("says the prototype's reasons, numbering each skipped row as in the file", () => {
    const rows = read(
      TITLES,
      "4121230001,80,78,84,72,82,86",
      "",
      "4121230099,80,78,84,72,82,86",
      "4121230002,80,78,84,72,82,101",
    );

    expect(rows.skipped).toEqual([
      {
        row: 4,
        nim: "4121230099",
        reason: "NIM tidak ada dalam data mahasiswa.",
      },
      {
        row: 5,
        nim: "4121230002",
        reason:
          "Skor harus angka 0–100, paling banyak 2 angka di belakang koma.",
      },
    ]);
  });

  it("uses the last ready row of a student in the file twice, and counts the others", () => {
    const rows = read(
      TITLES,
      "4121230001,60,60,60,60,60,60",
      "4121230002,80,78,84,72,82,86",
      "4121230001,80,78,84,72,82,86",
      "4121230001,80,78,84,72,82,101",
    );

    expect(rows.ready.map((row) => [row.nim, row.row])).toEqual([
      ["4121230001", 4],
      ["4121230002", 3],
    ]);
    expect(rows.ready[0]?.scores).toEqual(SILVER);
    expect(rows.duplicates).toBe(1);
    expect(rows.skipped).toHaveLength(1);
  });
});

describe("scoreOf", () => {
  it.each([
    ["80", 80],
    ["0", 0],
    ["100", 100],
    ["79.5", 79.5],
    ["79,5", 79.5],
    ["85,25", 85.25],
    ["64.99", 64.99],
    ["40.0", 40],
  ])("reads %s as %d, kept as written", (text, score) => {
    expect(scoreOf(text)).toBe(score);
  });

  it.each(["-1", "100.01", "85.255", "", "1e2", "0x50", ".5", "80.", "8 0"])(
    "refuses %s",
    (text) => {
      expect(scoreOf(text)).toBeNull();
    },
  );
});

describe("fileNims", () => {
  it("gives each NIM once, without the empty ones", () => {
    const result = readAssessmentFile(
      [
        TITLES,
        "4121230001,80,80,80,80,80,80",
        ",80,80,80,80,80,80",
        "4121230001,70,70,70,70,70,70",
      ].join("\n"),
    );
    if (!result.ok) throw new Error(result.error);

    expect(fileNims(result.value)).toEqual(["4121230001"]);
  });
});
