import { MEDALI_VALUES, type ValueKey } from "@/ui/medali-values";

/*
 * The rules of a character assessment. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/** The lowest and the highest score of one value. */
export const SCORE_MIN = 0;
export const SCORE_MAX = 100;

/** A score from 0 to 100, with at most two decimals, for each MEDALI value. */
export type Scores = Record<ValueKey, number>;

/** The predikat of the Skala predikat MEDALI, highest first. */
export const PREDICATES = ["gold", "silver", "bronze", "guidance"] as const;

export type Predicate = (typeof PREDICATES)[number];

/** The lowest Rerata of each predikat but the last, which takes the rest. */
export const GOLD_FROM = 85;
export const SILVER_FROM = 75;
export const BRONZE_FROM = 65;

/** A slider's level: 1 below 65, 2 from 65, 3 from 75, 4 from 85. */
export type Level = 1 | 2 | 3 | 4;

/** A number with at most two decimals in hundredths, whole, so adding stays exact. */
function hundredthsOf(number: number): number {
  return Math.round(number * 100);
}

export function totalOf(scores: Scores): number {
  let hundredths = 0;
  for (const { key } of MEDALI_VALUES) hundredths += hundredthsOf(scores[key]);
  return hundredths / 100;
}

/**
 * Rerata in tenths, as a whole number: kept whole, adding the Rerata of
 * many students stays exact.
 */
export function rerataTenths(total: number): number {
  return Math.round((total * 10) / MEDALI_VALUES.length);
}

/**
 * Rerata in hundredths, as a whole number: the plain average of six
 * scores whose total is given, to two decimals.
 */
export function rerataHundredths(total: number): number {
  return Math.round(hundredthsOf(total) / MEDALI_VALUES.length);
}

/** Rerata of six scores whose total is given, to two decimals. */
export function rerataFromTotal(total: number): number {
  return rerataHundredths(total) / 100;
}

/** Rerata: the plain average of the six scores, to two decimals. */
export function rerataOf(scores: Scores): number {
  return rerataFromTotal(totalOf(scores));
}

/**
 * The predikat of a Rerata, given as shown, to two decimals: 84,995
 * shows as 85,00, so it is Emas.
 */
export function predicateOf(rerata: number): Predicate {
  if (rerata >= GOLD_FROM) return "gold";
  if (rerata >= SILVER_FROM) return "silver";
  if (rerata >= BRONZE_FROM) return "bronze";
  return "guidance";
}

/**
 * The level a slider's score falls in, which picks its main indicator.
 * The levels have the boundaries of the predikat, as in the prototype,
 * and a score with decimals is compared exactly: 64,99 is level 1.
 */
export function levelOf(score: number): Level {
  if (score >= GOLD_FROM) return 4;
  if (score >= SILVER_FROM) return 3;
  if (score >= BRONZE_FROM) return 2;
  return 1;
}
