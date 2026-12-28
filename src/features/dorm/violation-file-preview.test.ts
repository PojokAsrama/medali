import { describe, expect, it } from "vitest";
import type { ReadyViolationRow, SkippedViolationRow } from "./violation-file";
import { violationPreviewOf } from "./violation-file-preview";

function ready(row: number): ReadyViolationRow {
  return {
    row,
    idBam: `L-${row}`,
    studentId: "a",
    nim: "4121230001",
    name: "Ani",
    dorm: "wismantara_putri",
    typeId: "apel",
    typeCode: "r_apel",
    reason: "Tidak mengikuti apel dan/atau pengecekan",
    points: 5,
    punishment: "tks",
    otherPunishment: "",
    day: "2026-12-28",
    announcedAt: new Date("2026-12-28T12:30:00Z"),
  };
}

function skipped(row: number): SkippedViolationRow {
  return {
    row,
    nim: "4121230404",
    reason: "NIM tidak ada dalam data mahasiswa.",
  };
}

describe("violationPreviewOf", () => {
  it("counts every row, and shows the first six ready and the first 30 skipped", () => {
    const preview = violationPreviewOf({
      ready: Array.from({ length: 8 }, (_, index) => ready(index + 2)),
      skipped: Array.from({ length: 31 }, (_, index) => skipped(index + 20)),
    });

    expect(preview.ready).toBe(8);
    expect(preview.firstRows.map((row) => row.row)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(preview.skipped).toBe(31);
    expect(preview.firstSkipped).toHaveLength(30);
  });

  it("shows of a ready row its id_bam, NIM, name, Kode, Alasan, points, Hukuman and days", () => {
    const [row] = violationPreviewOf({
      ready: [ready(2)],
      skipped: [],
    }).firstRows;

    expect(row).toEqual({
      row: 2,
      idBam: "L-2",
      nim: "4121230001",
      name: "Ani",
      typeCode: "r_apel",
      reason: "Tidak mengikuti apel dan/atau pengecekan",
      points: 5,
      punishment: "tks",
      otherPunishment: "",
      day: "2026-12-28",
      announcedAt: new Date("2026-12-28T12:30:00Z"),
    });
  });
});
