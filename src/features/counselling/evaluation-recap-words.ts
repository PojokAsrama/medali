import { EVALUATIONS_SHOWN_FROM } from "./evaluation-statements";

/*
 * The words of "Rekap Evaluasi Konseling" on Konseling. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

export const RECAP_TITLE = "Rekap Evaluasi Konseling";

export const ALL_COUNSELLORS = "Semua konselor";

export const RECAP_TOO_FEW = `Rekap tampil setelah ada ${EVALUATIONS_SHOWN_FROM} evaluasi.`;

export function evaluationCountWords(count: number): string {
  return `Jumlah evaluasi: ${count}`;
}

/** An average of the scores 1 to 5, with two decimals, such as 4,33. */
export function shownScoreAverage(average: number): string {
  return average.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
