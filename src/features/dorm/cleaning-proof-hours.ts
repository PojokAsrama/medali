import type { Parsed } from "@/parsed";
import { HOUR_AND_MINUTE } from "./other-hours-input";

/*
 * "Jam kirim bukti": when the residents of a dorm may send proof of a
 * cleaning duty, and up to when a photo after is on time. Read by the
 * screen parts in the browser, so nothing here may take from the database
 * code. Times are campus times to the minute, such as 06:00, which
 * compare as text.
 */

/** The hours of one dorm on one day, each as HH:MM. */
export interface ProofHours {
  /** Buka: sending opens. */
  opensAt: string;
  /** Batas tepat waktu: a photo after up to and with it is on time. */
  onTimeUntil: string;
  /** Tutup: sending closes after this minute. */
  closesAt: string;
}

/** The hours of a dorm whose hours were never set. */
export const DEFAULT_PROOF_HOURS: ProofHours = {
  opensAt: "05:00",
  onTimeUntil: "06:00",
  closesAt: "09:00",
};

/** A time as the screens show it, such as 05.00. */
export function clockWords(time: string): string {
  return time.slice(0, 5).replace(":", ".");
}

/** A time as stored, such as 05:00:00, to the minute. */
export function toMinute(time: string): string {
  return time.slice(0, 5);
}

/**
 * The hours as the card of a resident says them: "Dibuka pukul 05.00
 * sampai 09.00 WIB; tepat waktu bila foto sesudah terkirim paling lambat
 * pukul 06.00 WIB."
 */
export function proofHoursWords(hours: ProofHours): string {
  return `Dibuka pukul ${clockWords(hours.opensAt)} sampai ${clockWords(hours.closesAt)} WIB; tepat waktu bila foto sesudah terkirim paling lambat pukul ${clockWords(hours.onTimeUntil)} WIB.`;
}

/** What "Simpan jam" sends, not trusted. */
export type SentProofHours = Record<keyof ProofHours, string>;

const FIELD_WORDS: Record<keyof ProofHours, string> = {
  opensAt: "jam buka",
  onTimeUntil: "batas tepat waktu",
  closesAt: "jam tutup",
};

/** A time as typed, 05.00 or 05:00, written as a time field sends it. */
function sentTime(time: string): string {
  return time.trim().replace(".", ":");
}

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/**
 * Checks the three times of "Jam kirim bukti": each a time of one day,
 * as HH.MM or HH:MM, buka before batas tepat waktu, and that not after
 * tutup.
 */
export function parseProofHours(sent: SentProofHours): Parsed<ProofHours> {
  const hours = {
    opensAt: sentTime(sent.opensAt),
    onTimeUntil: sentTime(sent.onTimeUntil),
    closesAt: sentTime(sent.closesAt),
  };
  for (const field of ["opensAt", "onTimeUntil", "closesAt"] as const) {
    if (!HOUR_AND_MINUTE.test(hours[field])) {
      return refused(`Isi ${FIELD_WORDS[field]}, misalnya 05.00.`);
    }
  }
  if (hours.onTimeUntil <= hours.opensAt) {
    return refused("Batas tepat waktu harus setelah jam buka.");
  }
  if (hours.closesAt < hours.onTimeUntil) {
    return refused("Jam tutup tidak boleh sebelum batas tepat waktu.");
  }
  return { ok: true, value: hours };
}

/** The hours as "Jam kirim bukti" lists them: "buka 05.00, tepat waktu sampai 06.00, tutup 09.00 WIB". */
export function proofHoursSummary(hours: ProofHours): string {
  return `buka ${clockWords(hours.opensAt)}, tepat waktu sampai ${clockWords(hours.onTimeUntil)}, tutup ${clockWords(hours.closesAt)} WIB`;
}
