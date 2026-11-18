/*
 * A score from 0 to 100 with at most two decimals, as typed and as
 * shown, for every area that takes such scores. Read by the forms in the
 * browser and by the server, so nothing here may take from the database
 * code.
 */

export const SCORE_NOT_VALID =
  "Skor harus angka 0–100, paling banyak 2 angka di belakang koma.";

/**
 * 0 or a whole number without a leading zero, of at most three digits,
 * then at most two decimals after a comma or a dot, since some phones
 * show only a dot on their keypad.
 */
const SCORE_NUMBER = /^(0|[1-9]\d{0,2})([.,]\d{1,2})?$/;

/**
 * A typed score as a number, or null when it is not one from `min` to
 * `max` with at most two decimals. A number with at most two decimals
 * never lands on the other side of a whole limit, so a rule on it is
 * exact.
 */
export function decimalScoreOf(
  typed: string,
  min: number,
  max: number,
): number | null {
  const trimmed = typed.trim();
  if (!SCORE_NUMBER.test(trimmed)) return null;
  const number = Number(trimmed.replace(",", "."));
  if (number < min || number > max) return null;
  return number;
}

/**
 * A score always with two decimals, such as 85,25 or 80,00, so every
 * score of a column has one form; "-" for none.
 */
export function shownScore(score: number | null): string {
  if (score === null) return "-";
  return score.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
