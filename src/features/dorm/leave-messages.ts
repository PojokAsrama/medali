import type { Parsed } from "@/parsed";
import type { FormState } from "@/ui/form-message";
import { refusedSave } from "@/ui/save-not-sent";
import type { RecommendationWords } from "./leave-card";
import type { LeaveStatus } from "./leave-ids";
import { STATUS_WORDS } from "./leave-words";

/** What asking for or cancelling leave answers to a role without the right. */
export const ASK_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengajukan izin asrama.",
} as const;

/** What deciding answers to a role without the right. */
export const DECIDE_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak menyetujui atau menolak izin asrama.",
} as const;

/** What a review answers to a role without the right to review that request. */
export const REVIEW_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak memeriksa izin asrama ini.",
} as const;

/** What a review answers once the reviewer's role recommended the request. */
export const ALREADY_RECOMMENDED: StaleRefusal = {
  ok: false,
  error:
    "Izin ini sudah direkomendasikan peran Anda, jadi pemeriksaan Anda tidak disimpan. Muat ulang halaman.",
  stale: true,
};

/** What asking answers to a student who lives in no dorm today. */
export const NOT_A_RESIDENT = {
  ok: false,
  error:
    "Izin asrama hanya dapat diajukan oleh mahasiswa yang tinggal di asrama.",
} as const;

/** What cancelling answers to a student who lives in no dorm today. */
export const CANCEL_NOT_A_RESIDENT = {
  ok: false,
  error:
    "Izin asrama hanya dapat dibatalkan oleh mahasiswa yang tinggal di asrama.",
} as const;

/**
 * What a request answers when its key is that of a request it did not
 * just add: the form was sent before and changed since, or the key is not
 * its own.
 */
export const LEAVE_ALREADY_SENT = {
  ok: false,
  error:
    "Formulir ini sudah pernah terkirim, jadi isian yang sekarang tidak disimpan. Muat ulang halaman, periksa Riwayat izin saya, lalu ajukan lagi bila masih perlu.",
} as const;

export const LEAVE_OVERLAPS = {
  ok: false,
  error:
    "Waktu izin bertabrakan dengan izin lain yang masih diajukan atau disetujui.",
} as const;

/** What a cancel or a decision answers for a request it may not reach. */
export const LEAVE_NOT_FOUND = {
  ok: false,
  error: "Izin ini tidak ditemukan. Muat ulang halaman.",
} as const;

export const REJECTION_NEEDS_NOTE = {
  ok: false,
  error: "Tulis alasan penolakan di kolom catatan.",
} as const;

function statusWords(status: LeaveStatus): string {
  return STATUS_WORDS[status].toLowerCase();
}

/** What a cancel answers when the request no longer waits. */
export function tooLateToCancel(status: LeaveStatus) {
  return {
    ok: false,
    error: `Izin ini sudah ${statusWords(status)}, jadi tidak dapat dibatalkan lagi. Muat ulang halaman.`,
  } as const;
}

/**
 * A refusal of a decision because the request or report was decided or
 * cancelled first: the list it was pressed on is out of date.
 */
export interface StaleRefusal {
  ok: false;
  error: string;
  stale: true;
}

/** What a decision on a request or a report gives: what it made it, or why not. */
export type Decided<T> = Parsed<T> | StaleRefusal;

/** What a decision answers when the request no longer waits. */
export function tooLateToDecide(status: LeaveStatus): StaleRefusal {
  return {
    ok: false,
    error: `Izin ini sudah ${statusWords(status)} lebih dulu, jadi keputusan Anda tidak disimpan. Muat ulang halaman.`,
    stale: true,
  };
}

/** What a decision on a request or a report answers the screen. */
export interface DecisionAnswer extends FormState {
  /** Whether it was refused as decided or cancelled first. */
  stale: boolean;
}

/** What a review answers the screen: with a recommendation, the request's recommendations now. */
export interface ReviewAnswer extends DecisionAnswer {
  recommendations: RecommendationWords[] | null;
}

/** A decision that threw on its way, with its words. */
export function refusedDecisionWith(message: string): DecisionAnswer {
  return { ...refusedSave(message), stale: false };
}

/** A refused decision as the screen is answered. */
export function refusedDecision(
  refusal: { ok: false; error: string } | StaleRefusal,
): DecisionAnswer {
  return {
    error: refusal.error,
    done: null,
    stale: "stale" in refusal && refusal.stale,
  };
}

/** A kept decision as the screen is answered. */
export function keptDecision(done: string | null): DecisionAnswer {
  return { error: null, done, stale: false };
}
