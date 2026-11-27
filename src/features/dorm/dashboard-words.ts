import { DORM_IDS, DORM_SHORT_NAMES, type DormId } from "@/dorms/dorms";
import type { ResidentsByDorm } from "./activity-audience";
import { attendanceRate, rateWords } from "./attendance-rate";
import type { Attendance } from "./dashboard-tally";

/*
 * How Dashboard asrama says its numbers. Read by the screen parts in the
 * browser too, so nothing here may take from the database code.
 */

function shown(amount: number): string {
  return amount.toLocaleString("id-ID");
}

/** Each chosen dorm's short name with its residents, such as "Dana Rakca 30". */
export function residentsNote(
  residents: ResidentsByDorm,
  dorms: readonly DormId[],
): string {
  return dorms
    .map((dorm) => `${DORM_SHORT_NAMES[dorm]} ${shown(residents[dorm])}`)
    .join(" · ");
}

export function totalResidents(residents: ResidentsByDorm): number {
  let total = 0;
  for (const dorm of DORM_IDS) total += residents[dorm];
  return total;
}

/** Under "Sedang di luar asrama": how many are late, as in the prototype. */
export function outNote(outLate: number): string {
  if (outLate === 0) return "dengan izin disetujui";
  return `${shown(outLate)} terlambat kembali`;
}

/** How far a bar is filled, from 0 to 1, and the words beside it. */
export interface BarFill {
  share: number;
  words: string;
}

/** A bar of Kehadiran: its rate, or empty with "-" when no one was counted. */
export function rateBar(attendance: Attendance): BarFill {
  const { present, absent } = attendance;
  const rate = attendanceRate(present, present + absent);
  return { share: rate === null ? 0 : rate / 100, words: rateWords(rate) };
}

/** A bar of a number, filled by its share of the total. */
export function countBar(amount: number, total: number): BarFill {
  return { share: total === 0 ? 0 : amount / total, words: shown(amount) };
}

/** How many activities Kehadiran counts, and how many are announced and over. */
export interface ActivitiesCounted {
  activities: number;
  announced: number;
}

/**
 * Why Kehadiran counts no activity, or null when it counts some: none is
 * announced, or none announced has a student the account sees.
 */
export function noActivityWords(counted: ActivitiesCounted): string | null {
  if (counted.activities > 0) return null;
  if (counted.announced === 0) return "Belum ada kegiatan yang diumumkan";
  return "Belum ada kegiatan yang diikuti penghuni yang Anda lihat";
}

/** Under "Kehadiran 7 hari terakhir": how many activities it counts. */
export function attendanceNote(counted: ActivitiesCounted): string {
  return (
    noActivityWords(counted) ??
    `${shown(counted.activities)} kegiatan, izin tidak dihitung`
  );
}
