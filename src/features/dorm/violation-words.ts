import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { shownDay } from "@/ui/day";
import type { Punishment } from "./violation-ids";
import { appealEndOf, type ViolationStatus } from "./violation-status";

/*
 * How Pelanggaran asrama says things on screen. Read by the screen parts
 * in the browser, so nothing here may take from the database code.
 */

export const PUNISHMENT_WORDS: Record<Punishment, string> = {
  direct_action: "Penindakan langsung",
  warning: "Teguran",
  tks: "TKS",
  other: "Hukuman lainnya",
  bam_clarification: "Klarifikasi ke BAM",
};

export const STATUS_WORDS: Record<ViolationStatus, string> = {
  bam_clarification: "Klarifikasi ke BAM",
  scheduled: "Terjadwal",
  appeal: "Masa advokasi",
  appeal_waiting: "Advokasi diproses",
  appeal_accepted: "Advokasi diterima",
  escalated: "Naik ke Pengelola",
  reduced: "Dikurangi",
};

/** What a violation recorded before "Jenis pelanggaran" existed shows until its type is picked. */
export const UNTYPED_WORDS = "Belum berjenis";

/** Said of a violation from a violation file, where one of the form shows its appeal time. */
export const APPEAL_THROUGH_BAM = "Advokasi lewat BAM";

/** The punishment as a list shows it: what Hukuman lainnya is, when it is that. */
export function punishmentText(
  punishment: Punishment,
  otherPunishment: string,
): string {
  if (punishment === "other" && otherPunishment !== "") return otherPunishment;
  return PUNISHMENT_WORDS[punishment];
}

/** A moment on campus as the tab shows it, such as 12 Okt 2026 21:00. */
export function shownHour(at: Date): string {
  return `${shownDay(campusDay(at))} ${campusTime(at)}`;
}

/** What a kept list of violations answers: how many, when announced, and until when to appeal. */
export function scheduledWords(count: number, announcedAt: Date): string {
  return `${count} pelanggaran disimpan dan dijadwalkan diumumkan ${shownHour(announcedAt)}. Advokasi dapat diajukan sampai ${shownHour(appealEndOf(announcedAt))}.`;
}
