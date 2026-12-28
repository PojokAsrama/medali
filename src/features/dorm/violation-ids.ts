import { DECISION_NOTE_MAX_LENGTH } from "./leave-ids";

/*
 * The fixed values of Pelanggaran asrama. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/** Jenis hukuman BAM chooses: Penindakan langsung, Teguran, TKS or Hukuman lainnya. */
export const CHOSEN_PUNISHMENTS = [
  "direct_action",
  "warning",
  "tks",
  "other",
] as const;

/**
 * Klarifikasi ke BAM: given only when BAM - KI rejects a return report,
 * never chosen on the form. It has no advocacy time, never goes up to
 * Pengelola Asrama, and never counts toward SP.
 */
export const BAM_CLARIFICATION = "bam_clarification";

/** Every Jenis hukuman a violation may have. */
export const PUNISHMENTS = [...CHOSEN_PUNISHMENTS, BAM_CLARIFICATION] as const;

export type Punishment = (typeof PUNISHMENTS)[number];

/**
 * What a line of the log of a violation records: its entry, its cancel,
 * the appeal of its resident and the decision on that appeal, its
 * reduction by Pengelola Asrama and the undoing of that, its removal
 * as a wrong entry, the type picked for a violation recorded before
 * "Jenis pelanggaran" existed, its Binsik or TKS said not carried
 * out, then carried out, and its clearing once BAM accepted its appeal
 * and the undoing of that.
 */
export const VIOLATION_CHANGE_ACTIONS = [
  "entered",
  "cancelled",
  "appealed",
  "appeal_accepted",
  "appeal_rejected",
  "reduced",
  "reduction_undone",
  "removed",
  "typed",
  "follow_up_missed",
  "follow_up_done",
  "cleared",
  "clearing_undone",
] as const;

/** How long the Alasan of "Hapus (salah input)" is, without spaces around it. */
export const REMOVAL_REASON_MIN_LENGTH = 5;
export const REMOVAL_REASON_MAX_LENGTH = 500;

/**
 * How many days after its announcement BAM - KI and BAM - Kabid Sisfo
 * may remove a wrong entry, as the BAM system allows for advocacy.
 */
export const REMOVAL_DAYS = 7;

/**
 * How long "Dasar pengurangan (hasil klarifikasi yang diterima)" is,
 * without spaces around it. The least is the prototype's value.
 */
export const REDUCTION_REASON_MIN_LENGTH = 5;
export const REDUCTION_REASON_MAX_LENGTH = 500;

/** The most violations one press of "Kurangi" reduces. */
export const REDUCTIONS_PER_SEND_MAX = 50;

/**
 * Reasons as they were typed before "Jenis pelanggaran" existed, when any
 * reason could be typed. Sample data gives them to its old violations,
 * which are "Belum berjenis".
 */
export const VIOLATION_REASONS = [
  "Terlambat apel pagi",
  "Tidak mengikuti kegiatan asrama tanpa keterangan",
  "Kamar tidak rapi saat pemeriksaan",
  "Keluar asrama tanpa izin",
  "Terlambat kembali dari izin",
  "Membuat kegaduhan pada jam istirahat",
  "Tidak berpakaian sesuai ketentuan",
  "Tidak melaksanakan jadwal piket kebersihan",
] as const;

/** How long Alasan pelanggaran is, without spaces around it. */
export const REASON_MIN_LENGTH = 3;
export const REASON_MAX_LENGTH = 200;

/** What the reason of Klarifikasi ke BAM starts with, before the note of BAM - KI. */
const RETURN_REJECTED = "Laporan kembali ditolak: ";

/** The reason of Klarifikasi ke BAM: the note of BAM - KI on the rejected report. */
export function returnRejectedReason(note: string): string {
  return `${RETURN_REJECTED}${note}`;
}

/** The longest reason of Klarifikasi ke BAM: its start and the longest note. */
export const CLARIFICATION_REASON_MAX_LENGTH =
  RETURN_REJECTED.length + DECISION_NOTE_MAX_LENGTH;

/** The most letters "Hukuman lainnya" holds. */
export const OTHER_PUNISHMENT_MAX_LENGTH = 100;

/** The most violations one press of "Simpan dan jadwalkan publikasi" keeps. */
export const VIOLATIONS_PER_SAVE_MAX = 50;

/**
 * How long a resident may appeal after the announcement, after which the
 * violation goes up to Pengelola Asrama. The prototype's value, to be
 * confirmed by the campus.
 */
export const APPEAL_HOURS = 3;

/** The hour the form offers for the announcement, as in the prototype. */
export const ANNOUNCEMENT_TIME = "21:00";

/** How many rows one page of each list of the tab shows. */
export const VIOLATIONS_PAGE_SIZE = 20;
