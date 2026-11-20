import { PREVIEW_ROWS, PREVIEW_SKIPPED } from "@/files/csv-file";
import type {
  HistoricalFileRows,
  ReadyHistoricalRow,
  SkippedHistoricalRow,
} from "./historical-file";

/** A ready row as the preview shows it. */
export type HistoricalPreviewRow = Omit<ReadyHistoricalRow, "studentId">;

/** What the screen shows of a checked historical grade file, before anything is saved. */
export interface HistoricalFilePreview {
  ready: number;
  firstRows: HistoricalPreviewRow[];
  skipped: number;
  firstSkipped: SkippedHistoricalRow[];
  /** How many ready rows give way to a later row of the same NIM. */
  duplicates: number;
}

export function historicalPreviewOf(
  rows: HistoricalFileRows,
): HistoricalFilePreview {
  const first = rows.ready.slice(0, PREVIEW_ROWS);
  return {
    ready: rows.ready.length,
    firstRows: first.map(({ studentId: _, ...shown }) => shown),
    skipped: rows.skipped.length,
    firstSkipped: rows.skipped.slice(0, PREVIEW_SKIPPED),
    duplicates: rows.duplicates,
  };
}
