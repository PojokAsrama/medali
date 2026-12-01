/** The "Ukuran target" a penetapan starts with. */
export const DEFAULT_TARGET_SIZE = 30;

/** The largest target size the database keeps. */
export const LARGEST_TARGET_SIZE = 32767;

/**
 * The target size that is used for what was asked: any whole number from
 * 1. What is no number, and an empty field, is the starting size.
 */
export function clampTargetSize(asked: number): number {
  if (Number.isNaN(asked) || asked === 0) return DEFAULT_TARGET_SIZE;
  const whole = Math.round(asked);
  if (whole < 1) return 1;
  if (whole > LARGEST_TARGET_SIZE) return LARGEST_TARGET_SIZE;
  return whole;
}

/**
 * How many groups the students of one program studi and jalur are split
 * into: as many as brings a group nearest to the target, with no limit on
 * the size of a group. Fewer students than the target still make one
 * group.
 */
export function groupCount(students: number, targetSize: number): number {
  if (students <= 0) return 0;
  const target = clampTargetSize(targetSize);
  return Math.max(1, Math.round(students / target));
}
