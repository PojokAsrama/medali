import { shownDay } from "@/ui/day";
import {
  EVALUATION_SCALE,
  EVALUATION_SUGGESTION_WORDS_MAX,
} from "./evaluation-statements";

/*
 * The words of "Evaluasi Penyelenggaraan Konseling" on Profil saya. Read
 * by the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** The line under the title: the day of the session it asks about. */
export function evaluatedSessionWords(day: string): string {
  return `Sesi konseling tanggal ${shownDay(day)}`;
}

export const SCALE_KEY_TITLE = "Keterangan skala:";

/** "1 = Sangat tidak setuju", and so on to 5. */
export const SCALE_KEY_LINES = EVALUATION_SCALE.map(
  (meaning, index) => `${index + 1} = ${meaning}`,
);

export const LOW_SCORE_LINE =
  "Jika Anda mengisi kurang dari 3, mohon untuk memberikan penjelasan dan memberikan masukan terkait hal-hal yang perlu ditingkatkan dalam penyelenggaraan konseling pada field Saran/Masukan";

/** The words at the two ends of the buttons 1 to 5 of a statement. */
export const SCALE_LOW_END = "Sangat Tidak Setuju";
export const SCALE_HIGH_END = "Sangat Setuju";

export const SUGGESTION_LABEL = "Saran/Masukan";

export const SEND_EVALUATION = "Kirim evaluasi";

/** What a send left out: the statements, counted from 1, and Saran/Masukan. */
export function missingWords(
  statements: readonly number[],
  suggestionMissing: boolean,
): string {
  const parts: string[] = [];
  if (statements.length > 0) parts.push(`pernyataan ${statements.join(", ")}`);
  if (suggestionMissing) parts.push(SUGGESTION_LABEL);
  return `Belum diisi: ${parts.join(" dan ")}.`;
}

export const SUGGESTION_TOO_LONG = `${SUGGESTION_LABEL} paling banyak ${EVALUATION_SUGGESTION_WORDS_MAX} kata.`;

export const EVALUATION_NOT_READ =
  "Evaluasi tidak terbaca. Muat ulang halaman, lalu kirim lagi.";

export const EVALUATION_NOT_ALLOWED =
  "Anda tidak dapat mengisi evaluasi untuk sesi konseling ini.";

export const EVALUATION_ALREADY_SENT =
  "Evaluasi sesi konseling ini sudah terkirim dan tidak dapat diubah.";

export const EVALUATION_THANKS =
  "Terima kasih. Evaluasi penyelenggaraan konseling Anda terkirim.";
