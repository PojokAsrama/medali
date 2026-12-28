import { PREVIEW_ROWS, PREVIEW_SKIPPED } from "@/files/csv-file";
import type { SkippedViolationRow, ViolationFileRows } from "./violation-file";
import type { Punishment } from "./violation-ids";

/** A ready row as the preview shows it. */
export interface ViolationPreviewRow {
  row: number;
  idBam: string;
  nim: string;
  name: string;
  typeCode: string;
  reason: string;
  points: number;
  punishment: Punishment;
  otherPunishment: string;
  day: string;
  announcedAt: Date;
}

/** What the screen shows of a checked violation file, before anything is saved. */
export interface ViolationFilePreview {
  ready: number;
  firstRows: ViolationPreviewRow[];
  skipped: number;
  firstSkipped: SkippedViolationRow[];
}

export function violationPreviewOf(
  rows: ViolationFileRows,
): ViolationFilePreview {
  const first = rows.ready.slice(0, PREVIEW_ROWS);
  return {
    ready: rows.ready.length,
    firstRows: first.map((row) => ({
      row: row.row,
      idBam: row.idBam,
      nim: row.nim,
      name: row.name,
      typeCode: row.typeCode,
      reason: row.reason,
      points: row.points,
      punishment: row.punishment,
      otherPunishment: row.otherPunishment,
      day: row.day,
      announcedAt: row.announcedAt,
    })),
    skipped: rows.skipped.length,
    firstSkipped: rows.skipped.slice(0, PREVIEW_SKIPPED),
  };
}
