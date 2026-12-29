import { describe, expect, it } from "vitest";
import { MAX_FILE_ROWS } from "@/files/csv-file";
import { absenceKey } from "./absence-key";
import {
  ALREADY_RECORDED,
  BAD_ANNOUNCEMENT,
  BAD_DAY,
  BAD_ID_BAM,
  BAD_POINTS,
  type FileFacts,
  type FileResident,
  type FileType,
  fileIdBams,
  fileNims,
  NOT_RESIDENT,
  REPEATED_IN_FILE,
  readViolationFile,
  savedBeforeReason,
  UNKNOWN_CODE,
  UNKNOWN_FOLLOW_UP,
  UNKNOWN_NIM,
  type ViolationFileRows,
  violationFileRows,
} from "./violation-file";
import { violationTemplateCsv } from "./violation-file-columns";
import { NOT_FOR_YOURSELF } from "./violation-input";

const TITLES = "id_bam,nim,kode_jenis,tanggal,diumumkan,poin,tindak_lanjut";

/** 2026-12-28 20:00 on campus. */
const NOW = new Date("2026-12-28T13:00:00Z");

const RESIDENTS = new Map<string, FileResident>([
  ["4121230001", { id: "a", name: "Ani", dorm: "wismantara_putri" }],
  ["4121230002", { id: "b", name: "Budi", dorm: "wismantara_putra" }],
  ["4121230003", { id: "c", name: "Luar", dorm: null }],
  ["4121230009", { id: "own", name: "Saya", dorm: "dana_rakca" }],
  ["4121239999", { id: "t", name: "Templat", dorm: "cipta_bakti" }],
]);

const TYPES = new Map<string, FileType>([
  ["r_apel", { id: "apel", name: "Tidak apel" }],
  ["t_makan", { id: "makan", name: "Telat" }],
  ["s_tamu", { id: "tamu", name: "Tamu" }],
]);

function facts(more: Partial<FileFacts> = {}): FileFacts {
  return {
    residents: RESIDENTS,
    types: TYPES,
    savedIdBams: new Set(),
    recordedAbsences: new Set(),
    ownStudentId: "own",
    now: NOW,
    ...more,
  };
}

function read(lines: string[], more: Partial<FileFacts> = {}) {
  const result = readViolationFile(lines.join("\n"));
  if (!result.ok) throw new Error(result.error);
  return violationFileRows(result.value, facts(more));
}

function reasonFor(line: string, more: Partial<FileFacts> = {}) {
  return read([TITLES, line], more).skipped[0]?.reason;
}

describe("readViolationFile and violationFileRows", () => {
  it("reads the template: its example row is ready", () => {
    const result = readViolationFile(violationTemplateCsv());
    if (!result.ok) throw new Error(result.error);

    const rows: ViolationFileRows = violationFileRows(result.value, facts());

    expect(rows.skipped).toEqual([]);
    expect(rows.ready).toEqual([
      {
        row: 2,
        idBam: "L-20261228-0001",
        studentId: "t",
        nim: "4121239999",
        name: "Templat",
        dorm: "cipta_bakti",
        typeId: "apel",
        typeCode: "r_apel",
        reason: "Tidak apel",
        points: 5,
        punishment: "tks",
        otherPunishment: "",
        day: "2026-12-28",
        announcedAt: new Date("2026-12-28T12:30:00Z"),
      },
    ]);
  });

  it("gives the punishment of the row's tindak_lanjut: Binsik, TKS and UPK, in any letter case", () => {
    const rows = read([
      TITLES,
      "L-1,4121230001,t_makan,2026-12-27,2026-12-27 21:00,1,binsik",
      "L-2,4121230001,r_apel,2026-12-27,2026-12-27 21:00,5,TKS",
      "L-3,4121230002,s_tamu,2026-12-27,2026-12-27 21:00,15,UPK",
    ]);

    expect(rows.skipped).toEqual([]);
    expect(
      rows.ready.map(({ punishment, otherPunishment }) => [
        punishment,
        otherPunishment,
      ]),
    ).toEqual([
      ["direct_action", ""],
      ["tks", ""],
      ["other", "Ditindaklanjuti UPK"],
    ]);
  });

  it("keeps the points of the row, the name of the type, and the resident's dorm", () => {
    const [row] = read([
      TITLES,
      "L-3,4121230002,s_tamu,2026-12-27,2026-12-27 21:00,20,TKS",
    ]).ready;

    expect(row).toMatchObject({
      points: 20,
      punishment: "tks",
      reason: "Tamu",
      dorm: "wismantara_putra",
      studentId: "b",
    });
  });

  it("takes an announcement in the past, and one 7 days after today", () => {
    const rows = read([
      TITLES,
      "L-1,4121230001,r_apel,2026-12-01,2026-12-01 21:00,5,TKS",
      "L-2,4121230001,r_apel,2026-12-28,2027-01-04 23:59,5,TKS",
      "L-3,4121230001,r_apel,2026-12-28,2026-12-28 00:00,5,TKS",
    ]);

    expect(rows.skipped).toEqual([]);
    expect(rows.ready).toHaveLength(3);
  });

  it.each([
    ["", BAD_ID_BAM],
    ["L".repeat(65), BAD_ID_BAM],
  ])("skips the id_bam %j", (idBam, reason) => {
    expect(
      reasonFor(`${idBam},4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS`),
    ).toBe(reason);
  });

  it("skips a NIM that is not in the data, and a student who lives in no dorm", () => {
    expect(
      reasonFor("L-1,4121230404,r_apel,2026-12-28,2026-12-28 21:00,5,TKS"),
    ).toBe(UNKNOWN_NIM);
    expect(
      reasonFor("L-1,4121230003,r_apel,2026-12-28,2026-12-28 21:00,5,TKS"),
    ).toBe(NOT_RESIDENT);
  });

  it("skips a violation of the uploader's own student", () => {
    expect(
      reasonFor("L-1,4121230009,r_apel,2026-12-28,2026-12-28 21:00,5,TKS"),
    ).toBe(NOT_FOR_YOURSELF);
  });

  it.each(["", "R_APEL", "r_tidak_ada"])("skips the kode_jenis %j", (code) => {
    expect(
      reasonFor(`L-1,4121230001,${code},2026-12-28,2026-12-28 21:00,5,TKS`),
    ).toBe(UNKNOWN_CODE);
  });

  it.each(["", "28-12-2026", "2026-02-30", "2026-12-29"])(
    "skips the tanggal %j",
    (day) => {
      expect(
        reasonFor(`L-1,4121230001,r_apel,${day},2026-12-29 21:00,5,TKS`),
      ).toBe(BAD_DAY);
    },
  );

  it.each([
    "",
    "2026-12-28",
    "2026-12-28 25:00",
    "28-12-2026 21:00",
    "2026-12-27 23:59",
    "2027-01-05 00:00",
  ])("skips the diumumkan %j", (announced) => {
    expect(
      reasonFor(`L-1,4121230001,r_apel,2026-12-28,${announced},5,TKS`),
    ).toBe(BAD_ANNOUNCEMENT);
  });

  it.each(["", "0", "-5", "5.5", "5 poin", "1001"])(
    "skips the poin %j",
    (points) => {
      expect(
        reasonFor(
          `L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,${points},TKS`,
        ),
      ).toBe(BAD_POINTS);
    },
  );

  it.each(["1", "1000"])("takes the poin %j", (points) => {
    expect(
      read([
        TITLES,
        `L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,${points},TKS`,
      ]).ready,
    ).toMatchObject([{ points: Number(points) }]);
  });

  it.each(["", "Teguran", "toString"])(
    "skips the tindak_lanjut %j",
    (followUp) => {
      expect(
        reasonFor(
          `L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,${followUp}`,
        ),
      ).toBe(UNKNOWN_FOLLOW_UP);
    },
  );

  it("skips an id_bam saved before, and one already in an earlier row of the file", () => {
    const rows = read(
      [
        TITLES,
        "L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-2,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-2,4121230002,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
      ],
      { savedIdBams: new Set(["L-1"]) },
    );

    expect(rows.ready.map((row) => row.idBam)).toEqual(["L-2"]);
    expect(rows.skipped).toEqual([
      { row: 2, nim: "4121230001", reason: savedBeforeReason("L-1") },
      { row: 4, nim: "4121230002", reason: REPEATED_IN_FILE },
    ]);
  });

  it("skips a row whose absence was recorded by the form or Usulan otomatis already: the same student, type and day", () => {
    const rows = read(
      [
        TITLES,
        "L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-2,4121230002,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-3,4121230001,t_makan,2026-12-28,2026-12-28 21:00,5,TKS",
      ],
      { recordedAbsences: new Set([absenceKey("a", "apel", "2026-12-28")]) },
    );

    expect(rows.ready.map((row) => row.idBam)).toEqual(["L-2", "L-3"]);
    expect(rows.skipped).toEqual([
      { row: 2, nim: "4121230001", reason: ALREADY_RECORDED },
    ]);
  });

  it("says each message as a whole sentence", () => {
    for (const message of [
      BAD_ID_BAM,
      UNKNOWN_NIM,
      NOT_RESIDENT,
      UNKNOWN_CODE,
      BAD_DAY,
      BAD_ANNOUNCEMENT,
      ALREADY_RECORDED,
      BAD_POINTS,
      UNKNOWN_FOLLOW_UP,
      REPEATED_IN_FILE,
      savedBeforeReason("L-1"),
    ]) {
      expect(message).toMatch(/\.$/);
    }
    expect(savedBeforeReason("L-1")).toBe("Sudah pernah diunggah (L-1).");
  });

  it("follows the titles of the first row in any order", () => {
    const rows = read([
      "tindak_lanjut,poin,diumumkan,tanggal,kode_jenis,nim,id_bam",
      "TKS,5,2026-12-28 21:00,2026-12-28,r_apel,4121230001,L-1",
    ]);

    expect(rows.ready).toMatchObject([{ idBam: "L-1", nim: "4121230001" }]);
  });

  it("names each NIM and each id_bam of the file once", () => {
    const result = readViolationFile(
      [
        TITLES,
        "L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-2,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
        "L-2,,r_apel,2026-12-28,2026-12-28 21:00,5,TKS",
      ].join("\n"),
    );
    if (!result.ok) throw new Error(result.error);

    expect(fileNims(result.value)).toEqual(["4121230001"]);
    expect(fileIdBams(result.value)).toEqual(["L-1", "L-2"]);
  });

  it("refuses a file of the five columns it had before, and names those it lacks", () => {
    const result = readViolationFile(
      "id_bam,nim,kode_jenis,tanggal,diumumkan\nL-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00",
    );

    expect(result).toEqual({
      ok: false,
      error:
        "Kolom tidak ditemukan: poin, tindak_lanjut. Samakan judul kolom dengan templat.",
    });
  });

  it("refuses a file with only titles", () => {
    expect(readViolationFile(TITLES)).toEqual({
      ok: false,
      error:
        "Berkas tidak berisi baris pelanggaran. Isi berkas sesuai templat, lalu unggah lagi.",
    });
  });

  it("reads the most rows allowed, and refuses one row more", () => {
    const row = "L-1,4121230001,r_apel,2026-12-28,2026-12-28 21:00,5,TKS";
    const most = [TITLES, ...Array(MAX_FILE_ROWS).fill(row)].join("\n");

    expect(readViolationFile(most).ok).toBe(true);
    expect(readViolationFile(`${most}\n${row}`).ok).toBe(false);
  });
});
