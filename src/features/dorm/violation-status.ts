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
 * announced and may still be appealed. Advokasi diproses: its appeal
 * waits for BAM. Advokasi diterima: its appeal was accepted and it never
 * counts. Naik ke Pengelola: the appeal time is over without an appeal,
 * its appeal was rejected, or it came from a violation file of BAM, whose
 * appeals go through BAM; it counts. Dikurangi: it went up and
 * Pengelola Asrama reduced it, so it no longer counts. Klarifikasi ke
 * BAM: BAM - KI rejected a return report; it stays so and never counts.
 */
export type ViolationStatus =
  | "bam_clarification"
  | "scheduled"
  | "appeal"
  | "appeal_waiting"
  | "appeal_accepted"
  | "escalated"
  | "reduced";

const HOUR_MS = 60 * 60 * 1000;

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
 * file has no Masa advokasi: it goes up at its announcement.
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
  if (!fromFile && now < appealEndOf(announcedAt)) return "appeal";
  return "escalated";
}

/**
 * Where a violation stands on a record, with whether it is reduced and
 * its punishment: Klarifikasi ke BAM stays so; only a violation that
 * went up is reduced, and it stays Dikurangi until the reduction is
 * undone.
 */
export function recordStatus(
  announcedAt: Date,
  appeal: AppealStatus | null,
  reduced: boolean,
  now: Date,
  punishment: Punishment,
  fromFile: boolean,
): ViolationStatus {
  if (punishment === BAM_CLARIFICATION) return "bam_clarification";
  if (reduced) return "reduced";
  return violationStatus(announcedAt, appeal, now, fromFile);
}
