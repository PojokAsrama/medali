import {
  SP1_POINTS,
  SP1_REJECTIONS,
  SP2_POINTS,
  SP2_REJECTIONS,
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
  /** Whether SP 1 of the semester is issued. */
  hasFirst: boolean;
  /** Whether SP 2 of the semester is issued. */
  hasSecond: boolean;
}

function meetsFirst(standing: WarningStanding): boolean {
  return standing.points >= SP1_POINTS || standing.rejected >= SP1_REJECTIONS;
}

function meetsSecond(standing: WarningStanding): boolean {
  return standing.points >= SP2_POINTS || standing.rejected >= SP2_REJECTIONS;
}

/**
 * The SP a resident is called for: SP 1 at 50 points of counted
 * violations or one rejected clarification; after SP 1, SP 2 at 100
 * points in all or a second rejected clarification; or none.
 */
export function neededLevel(standing: WarningStanding): WarningLevel | null {
  if (standing.hasSecond) return null;
  if (standing.hasFirst) return meetsSecond(standing) ? 2 : null;
  return meetsFirst(standing) ? 1 : null;
}

/** Why a resident is called for an SP, as the list says it. */
export function causesOf(
  standing: WarningStanding,
  level: WarningLevel,
): string[] {
  const { points, rejected } = standing;
  const causes: string[] = [];
  const pointsNeeded = level === 1 ? SP1_POINTS : SP2_POINTS;
  if (points >= pointsNeeded) causes.push(`${points} poin pelanggaran`);
  if (level === 1 && rejected >= SP1_REJECTIONS) {
    causes.push("klarifikasi kehadiran ditolak");
  }
  if (level === 2 && rejected >= SP2_REJECTIONS) {
    causes.push(`klarifikasi kehadiran ditolak lagi (${rejected} kali)`);
  }
  return causes;
}

/** How far a resident's points are from their next SP, as a number card says it. */
export interface WarningProgress {
  label: "Menuju panggilan SP 1" | "Menuju SP 2";
  /** As 30/50. */
  amount: string;
  note: string;
}

/**
 * The points of the semester toward the call for SP 1, out of 50, or
 * after SP 1 toward SP 2, out of 100 in all. A rejected clarification
 * calls on its own and is not counted here.
 */
export function progressOf(standing: WarningStanding): WarningProgress {
  const target = standing.hasFirst ? SP2_POINTS : SP1_POINTS;
  const label = standing.hasFirst ? "Menuju SP 2" : "Menuju panggilan SP 1";
  const amount = `${Math.min(standing.points, target)}/${target}`;
  if (standing.hasSecond) return { label, amount, note: "SP 2 sudah terbit" };
  if (standing.points >= target) {
    return { label, amount, note: "panggilan aktif" };
  }
  const left = target - standing.points;
  return { label, amount, note: `${left} poin lagi` };
}

/** The highest SP a resident was issued in the semester, or none. */
export function letterMark(standing: WarningStanding): WarningLevel | null {
  if (standing.hasSecond) return 2;
  if (standing.hasFirst) return 1;
  return null;
}
