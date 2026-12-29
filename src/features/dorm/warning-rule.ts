import {
  SP_POINTS,
  SP_REJECTIONS,
  WARNING_LEVELS,
  type WarningLevel,
} from "./warning-ids";

/*
 * When a resident is called for a warning letter, and why. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** Where a resident stands in a semester. */
export interface WarningStanding {
  /** Violations of the semester gone up to Pengelola Asrama. */
  counted: number;
  /** The points those violations keep, which call for an SP. */
  points: number;
  /**
   * Activities of the semester whose latest clarification of the
   * resident's absence was rejected, by BAM or by Pengelola Asrama.
   */
  rejected: number;
  /** The highest SP of the semester issued to them, or null for none. */
  issued: WarningLevel | null;
}

/** The SP that comes after the ones a resident was issued, or null after the last. */
export function nextLevel(issued: WarningLevel | null): WarningLevel | null {
  return WARNING_LEVELS.find((level) => level > (issued ?? 0)) ?? null;
}

/**
 * The SP a resident is called for: the one after those issued, once
 * their points or their rejected clarifications reach it; or none. The
 * SPs come one by one, however many points there are.
 */
export function neededLevel(standing: WarningStanding): WarningLevel | null {
  const next = nextLevel(standing.issued);
  if (next === null) return null;
  const isReached =
    standing.points >= SP_POINTS[next] ||
    standing.rejected >= SP_REJECTIONS[next];
  return isReached ? next : null;
}

/** Why a resident is called for an SP, as the list says it. */
export function causesOf(
  standing: WarningStanding,
  level: WarningLevel,
): string[] {
  const { points, rejected } = standing;
  const causes: string[] = [];
  if (points >= SP_POINTS[level]) causes.push(`${points} poin pelanggaran`);
  if (rejected >= SP_REJECTIONS[level]) {
    causes.push(
      level === 1
        ? "klarifikasi kehadiran ditolak"
        : `klarifikasi kehadiran ditolak lagi (${rejected} kali)`,
    );
  }
  return causes;
}

/** How far a resident's points are from their next SP, as a number card says it. */
export interface WarningProgress {
  /** "Menuju panggilan SP 1", then "Menuju SP 2" and "Menuju SP 3". */
  label: string;
  /** As 20/31. */
  amount: string;
  note: string;
}

/**
 * The points of the semester toward the next SP, or toward the last one
 * once it is issued. A rejected clarification calls on its own and is
 * not counted here.
 */
export function progressOf(standing: WarningStanding): WarningProgress {
  const { points, issued } = standing;
  const next = nextLevel(issued);
  const level = next ?? issued ?? 1;
  const target = SP_POINTS[level];
  const label = level === 1 ? "Menuju panggilan SP 1" : `Menuju SP ${level}`;
  const amount = `${Math.min(points, target)}/${target}`;
  if (next === null) return { label, amount, note: `SP ${level} sudah terbit` };
  if (points >= target) return { label, amount, note: "panggilan aktif" };
  return { label, amount, note: `${target - points} poin lagi` };
}
