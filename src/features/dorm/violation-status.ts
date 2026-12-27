import { campusDay } from "@/academic-periods/campus-day";
import type { AppealStatus } from "./appeal-ids";
import {
  APPEAL_HOURS,
  BAM_CLARIFICATION,
  type Punishment,
} from "./violation-ids";

/*
 * Where a violation stands, by the server's clock. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

/**
 * Terjadwal: it waits for its announcement hour. Masa advokasi: it is
 * announced and may still be appealed. Masa advokasi BAM: it came from a
 * violation file and may still be appealed through BAM, so it does not
 * count yet. Advokasi diproses: its appeal waits for BAM. Advokasi diterima: its appeal was accepted and it never
 * counts. Naik ke Pengelola: the appeal time is over without an appeal,
 * its appeal was rejected, or, for one from a violation file, Masa
 * advokasi BAM is over; it counts. Dikurangi: it went up and
 * Pengelola Asrama reduced it, so it no longer counts. Diputihkan: BAM accepted
 * the appeal of one from a violation file, so it no longer counts.
 * Klarifikasi ke BAM: BAM - KI rejected a return report; it stays so and never counts.
 */
export type ViolationStatus =
  | "bam_clarification"
  | "scheduled"
  | "appeal"
  | "bam_appeal"
  | "appeal_waiting"
  | "appeal_accepted"
  | "escalated"
  | "reduced"
  | "cleared";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** The moment a campus day begins, at 00:00 in campus time. */
export function campusDayStart(day: string): Date {
  return new Date(`${day}T00:00:00+07:00`);
}

/**
 * The moment a violation of a violation file announced at a moment starts
 * to count: 00:00 on campus two days after its announcement. BAM takes
 * appeals until 21:00 of the day after it, and its list of accepted ones
 * is uploaded that evening.
 */
export function fileCountsFrom(announcedAt: Date): Date {
  const dayStart = campusDayStart(campusDay(announcedAt));
  return new Date(dayStart.getTime() + 2 * DAY_MS);
}

/**
 * A violation of a violation file counts at a moment when it was
 * announced before this: the start of the campus day before.
 */
export function fileCountedBefore(now: Date): Date {
  return new Date(campusDayStart(campusDay(now)).getTime() - DAY_MS);
}

/** The moment the appeal time of a violation of the form announced at a moment ends. */
export function appealEndOf(announcedAt: Date): Date {
  return new Date(announcedAt.getTime() + APPEAL_HOURS * HOUR_MS);
}

/**
 * The latest announcement whose appeal time is over at a moment: every
 * violation of the form announced then or earlier has gone up to Pengelola Asrama.
 */
export function lastEscalatedAnnouncement(now: Date): Date {
  return new Date(now.getTime() - APPEAL_HOURS * HOUR_MS);
}

/**
 * Where a violation announced at a moment stands at another moment, with
 * the status of its appeal, or null without one. One from a violation
 * file has no Masa advokasi in Medali but that of BAM.
 */
export function violationStatus(
  announcedAt: Date,
  appeal: AppealStatus | null,
  now: Date,
  fromFile: boolean,
): ViolationStatus {
  if (now < announcedAt) return "scheduled";
  if (appeal === "waiting") return "appeal_waiting";
  if (appeal === "accepted") return "appeal_accepted";
  if (appeal === "rejected") return "escalated";
  if (fromFile) {
    return now < fileCountsFrom(announcedAt) ? "bam_appeal" : "escalated";
  }
  return now < appealEndOf(announcedAt) ? "appeal" : "escalated";
}

/**
 * Where a violation stands on a record, with whether it is reduced or
 * cleared and its punishment: Klarifikasi ke BAM stays so; only a violation that
 * went up is reduced, and it stays Dikurangi until the reduction is
 * undone; one cleared stays Diputihkan the same way.
 */
export function recordStatus(
  announcedAt: Date,
  appeal: AppealStatus | null,
  reduced: boolean,
  now: Date,
  punishment: Punishment,
  fromFile: boolean,
  cleared = false,
): ViolationStatus {
  if (punishment === BAM_CLARIFICATION) return "bam_clarification";
  if (cleared) return "cleared";
  if (reduced) return "reduced";
  return violationStatus(announcedAt, appeal, now, fromFile);
}
