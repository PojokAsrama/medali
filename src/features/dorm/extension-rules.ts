import {
  EXTENSION_MAX_HOURS,
  EXTENSION_REASON_MAX_LENGTH,
  EXTENSION_REASON_MIN_LENGTH,
  LEAVE_MAX_DAYS,
  type LeaveKind,
  type LeaveStatus,
  type SpecialReason,
} from "./leave-ids";
import { TOO_LONG } from "./leave-rules";
import { hoursBetween } from "./leave-time";
import { STATUS_WORDS } from "./leave-words";
import { needsReturn } from "./return-rules";

/*
 * When the return time of a leave may be made later. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

/**
 * Whose return time an account may make later: of every leave a resident
 * returns from, only of sick leave, or of none.
 */
export type ExtensionReach = "all" | "sick" | "none";

/** What a leave holds that decides whether it may be extended. */
export interface ExtendableLeave {
  kind: LeaveKind;
  status: LeaveStatus;
  specialReason: SpecialReason | null;
}

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const EXTEND_NOT_ALLOWED = refusal(
  "Anda tidak berhak memperpanjang jam kembali izin ini.",
);
export const ITMK_NOT_EXTENDED = refusal(
  "ITMK tidak memiliki jam kembali, jadi tidak dapat diperpanjang.",
);
export const NEW_END_NEEDED = refusal(
  "Isi tanggal dan jam pada Jam kembali baru.",
);
export const EXTENSION_REASON_NEEDED = refusal(
  `Tulis alasan perpanjangan, minimal ${EXTENSION_REASON_MIN_LENGTH} huruf.`,
);
export const EXTENSION_REASON_TOO_LONG = refusal(
  `Alasan perpanjangan paling banyak ${EXTENSION_REASON_MAX_LENGTH} huruf.`,
);
export const EXTENSION_TOO_FAR = refusal(
  `Sekali perpanjangan paling lama ${EXTENSION_MAX_HOURS} jam setelah jam kembali yang sekarang.`,
);
export const EXTENSION_TOO_LONG = refusal(TOO_LONG);
export const EXTENSION_OVERLAPS = refusal(
  "Jam kembali baru bertabrakan dengan izin lain mahasiswa ini yang masih diajukan atau disetujui.",
);

/** What an extension answers when the new time is not later than `end`, as the screens show it. */
export function notLaterThan(end: string) {
  return refusal(
    `Jam kembali baru harus setelah jam kembali yang sekarang, ${end}.`,
  );
}

/** What an extension answers for leave that is not approved, or is over. */
export function notExtendable(status: LeaveStatus) {
  if (status === "completed") {
    return refusal(
      "Mahasiswa ini sudah tercatat kembali, jadi izinnya tidak dapat diperpanjang. Muat ulang halaman.",
    );
  }
  return refusal(
    `Hanya izin yang disetujui yang dapat diperpanjang. Status izin ini ${STATUS_WORDS[status].toLowerCase()}.`,
  );
}

/** Whether leave is one BAM - Kesehatan reads: Izin khusus for "Sakit atau berobat". */
function isSick(leave: ExtendableLeave): boolean {
  return leave.kind === "special" && leave.specialReason === "sick";
}

/** Whether a reach holds a leave, whatever its status. */
export function reachesLeave(
  reach: ExtensionReach,
  leave: ExtendableLeave,
): boolean {
  if (reach === "none") return false;
  return reach === "all" || isSick(leave);
}

/**
 * Whether a card offers "Perpanjang jam kembali": on approved Izin pesiar
 * and Izin khusus in the account's reach, until the return is kept.
 */
export function offersExtension(
  reach: ExtensionReach,
  leave: ExtendableLeave,
): boolean {
  if (!needsReturn(leave.kind) || leave.status !== "approved") return false;
  return reachesLeave(reach, leave);
}

/** Why leave may not be extended whatever the new time, or null when it may. */
export function extensionFault(leave: ExtendableLeave) {
  if (!needsReturn(leave.kind)) return ITMK_NOT_EXTENDED;
  if (leave.status !== "approved") return notExtendable(leave.status);
  return null;
}

/** The latest return time one extension of a leave may give. */
export function latestExtension(startsAt: Date, endsAt: Date): Date {
  const hourMs = 60 * 60 * 1000;
  const oneStep = endsAt.getTime() + EXTENSION_MAX_HOURS * hourMs;
  const longest = startsAt.getTime() + LEAVE_MAX_DAYS * 24 * hourMs;
  return new Date(Math.min(oneStep, longest));
}

/**
 * Why a new return time is refused, or null when it fits: it must be
 * later than the one now, `shownEnd` on the screens, by 24 hours at most,
 * and the leave stays within the longest any may be.
 */
export function newEndFault(
  times: { startsAt: Date; endsAt: Date },
  newEnd: Date,
  shownEnd: string,
) {
  if (newEnd <= times.endsAt) return notLaterThan(shownEnd);
  if (hoursBetween(times.endsAt, newEnd) > EXTENSION_MAX_HOURS) {
    return EXTENSION_TOO_FAR;
  }
  if (hoursBetween(times.startsAt, newEnd) > LEAVE_MAX_DAYS * 24) {
    return EXTENSION_TOO_LONG;
  }
  return null;
}
