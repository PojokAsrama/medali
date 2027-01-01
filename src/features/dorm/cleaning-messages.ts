import { DORM_NAMES, type DormId } from "@/dorms/dorms";
import { dayWords } from "./activity-words";
import {
  BREAK_MAX_DAYS,
  BREAK_REASON_MAX_LETTERS,
  BREAK_REASON_MIN_LETTERS,
  CLEANING_NOTE_MAX_LENGTH,
  type CleaningResult,
  JUMP_MAX,
  PLACE_NAME_MAX_LENGTH,
  PLACE_NAME_MIN_LENGTH,
  SEND_BACK_MIN_LETTERS,
} from "./cleaning-ids";
import { clockWords, type ProofHours } from "./cleaning-proof-hours";
import type { StaleRefusal } from "./leave-messages";

/*
 * What Pembersihan asrama answers. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/** What a change to Pembersihan asrama answers to a role without the right. */
export const CLEANING_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengelola pembersihan asrama.",
} as const;

export const NAME_TOO_SHORT = {
  ok: false,
  error: `Nama tempat minimal ${PLACE_NAME_MIN_LENGTH} huruf.`,
} as const;

export const NAME_TOO_LONG = {
  ok: false,
  error: `Nama tempat paling panjang ${PLACE_NAME_MAX_LENGTH} huruf.`,
} as const;

export const NAME_TAKEN = {
  ok: false,
  error: "Tempat dengan nama ini sudah ada di asrama ini.",
} as const;

export const DORM_REFUSED = { ok: false, error: "Pilih asrama." } as const;

export const PLACE_NOT_FOUND = {
  ok: false,
  error: "Tempat tidak ditemukan. Muat ulang halaman.",
} as const;

export const FIRST_ROOM_MISSING = {
  ok: false,
  error: "Pilih lantai dan kamar awal.",
} as const;

export const START_REFUSED = {
  ok: false,
  error: "Isi tanggal mulai giliran.",
} as const;

export const ROLLING_DAY_REFUSED = {
  ok: false,
  error: "Pilih kapan sektor pindah.",
} as const;

export const ROLLING_WAY_REFUSED = {
  ok: false,
  error: "Pilih arah perpindahan.",
} as const;

export const JUMP_REFUSED = {
  ok: false,
  error: `Pilih lompatan 1 sampai ${JUMP_MAX} kamar.`,
} as const;

/** What "Simpan perpindahan" answers: the day it starts. */
export function rollingSaved(startsOn: string): string {
  return `Berlaku mulai ${dayWords(startsOn)}. Sampai hari itu sektor pindah dengan cara yang lama.`;
}

export const SECTOR_MISSING = "Isi nama sektor kamar ini.";

export const SECTOR_NAME_TWICE = "Nama sektor ini sudah dipakai kamar lain.";

export function sectorRefused(number: string, reason: string) {
  return { ok: false, error: `Kamar ${number}: ${reason}` } as const;
}

/** Said when the rooms or the places changed since the table was opened. */
export const FLOOR_CHANGED = {
  ok: false,
  error:
    "Kamar, sektor, atau tanggal mulai lantai ini sudah berubah. Muat ulang halaman.",
} as const;

/** What a floor with more places than rooms is told. */
export function morePlacesWords(left: readonly { name: string }[]): string {
  const names = left.map((place) => place.name).join("; ");
  return `Belum kebagian kamar: ${names}. Gabungkan atau hapus dulu supaya satu kamar satu sektor.`;
}

export function floorHasMorePlaces(left: readonly { name: string }[]) {
  return { ok: false, error: morePlacesWords(left) } as const;
}

/** What "Simpan sektor" answers. */
export function floorSaved(saved: {
  floor: number;
  places: number;
  startsOn: string;
}): string {
  return `${saved.places.toLocaleString("id-ID")} sektor lantai ${saved.floor} disimpan. ${sectorsStart(saved.startsOn)}`;
}

/** When a new order of a floor starts. */
export function sectorsStart(startsOn: string): string {
  return `Berlaku mulai ${dayWords(startsOn)}. Tugas hari ini tidak berubah.`;
}

export const PASTE_FLOOR_REFUSED = {
  ok: false,
  error: "Pilih asrama dan lantai yang berisi mahasiswa.",
} as const;

export const PASTE_EMPTY = "Tempel daftar tempat lebih dulu.";

export const PASTE_LINE_UNREAD =
  "Tulis nama tempat, tanda hubung, lalu nomor kamar, misalnya Musala - 201.";

export const PASTE_ROOM_TWICE =
  "Kamar ini sudah dipakai di baris lain. Satu kamar satu tempat.";

export const PASTE_NAME_TWICE = "Nama tempat ini sudah dipakai di baris lain.";

export function pastedRoomUnknown(number: string, floor: number): string {
  return `Kamar ${number} tidak ada di lantai ${floor} atau tidak berisi mahasiswa.`;
}

export function nameElsewhere(floor: number): string {
  return `Nama ini sudah dipakai tempat di lantai ${floor}.`;
}

/** What a pasted list answers for its first line that cannot be saved. */
export function pasteRefused(fault: { line: number; reason: string }) {
  const { line, reason } = fault;
  const error = line === 0 ? reason : `Baris ${line}: ${reason}`;
  return { ok: false, error } as const;
}

export const JOIN_MISSING = {
  ok: false,
  error: "Pilih tempat lain yang digabungkan.",
} as const;

export const JOIN_OTHER_FLOOR = {
  ok: false,
  error: "Hanya dua tempat di lantai yang sama yang dapat digabungkan.",
} as const;

export const DAY_REFUSED = { ok: false, error: "Pilih tanggal." } as const;

export const DAY_PAST = {
  ok: false,
  error: "Tanggal sudah lewat. Pilih hari ini atau sesudahnya.",
} as const;

export const ROOM_MISSING = {
  ok: false,
  error: "Pilih kamar bertugas.",
} as const;

export const ASSIGN_NOT_FOUND = {
  ok: false,
  error: "Tempat atau kamar tidak ditemukan. Muat ulang halaman.",
} as const;

export const ROOM_EMPTY = {
  ok: false,
  error: "Kamar ini tidak berpenghuni. Muat ulang halaman.",
} as const;

export const PLACE_TAKEN = {
  ok: false,
  error:
    "Tempat ini sudah ditugaskan ke kamar lain pada tanggal ini. Muat ulang halaman.",
} as const;

export const NOT_PLOTTED = "Kamar asrama ini belum diploting.";

export const DUTY_NOT_FOUND = {
  ok: false,
  error: "Tugas tidak ditemukan atau sudah lewat. Muat ulang halaman.",
} as const;

export const DUTY_ASSIGNED = "Kamar ditugaskan.";

export const ALL_SCHEDULED = "Semua kamar sudah dijadwalkan.";

export function ownRoomsAssigned(count: number): string {
  return `${count.toLocaleString("id-ID")} tugas kamar dijadwalkan.`;
}

export const DUTY_CANCELLED = "Tugas dibatalkan.";

export function placeAdded(name: string): string {
  return `Tempat ${name} ditambahkan.`;
}

/** What "Simpan daftar" answers. */
export function placesPasted(saved: { floor: number; places: number }): string {
  return `${saved.places.toLocaleString("id-ID")} tempat lantai ${saved.floor} disimpan. Tempat baru mulai pada tanggal yang dipilih, atau besok kalau tanggal itu hari ini atau sudah lewat. Tempat yang sudah berjalan tetap di kamarnya sampai hari pindah berikutnya.`;
}

export const PLACE_CHANGED = "Tempat diperbarui.";

export const BREAK_DAYS_REFUSED = {
  ok: false,
  error: "Isi tanggal mulai dan selesai libur.",
} as const;

export const BREAK_IN_THE_PAST = {
  ok: false,
  error: "Libur paling awal mulai hari ini.",
} as const;

export const BREAK_ENDS_BEFORE_START = {
  ok: false,
  error: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
} as const;

export const BREAK_TOO_LONG = {
  ok: false,
  error: `Libur paling lama ${BREAK_MAX_DAYS} hari.`,
} as const;

export const BREAK_REASON_REFUSED = {
  ok: false,
  error: `Tulis alasan libur, ${BREAK_REASON_MIN_LETTERS} sampai ${BREAK_REASON_MAX_LETTERS} huruf.`,
} as const;

export const BREAK_NOT_FOUND = {
  ok: false,
  error: "Libur ini sudah berakhir. Muat ulang halaman.",
} as const;

export const BREAK_ENDED = "Libur diakhiri.";

/** What the days of a "Libur" hold already when it is set. */
export interface FoundOnBreak {
  /** Duties BAM judged, which keep their judgement. */
  judged: number;
  /** Duties not judged whose rooms sent photos. */
  withProof: number;
  /** Repeats nobody did yet, which moved to a day after it. */
  moved: number;
}

/**
 * What "Liburkan" answers: the dorm with its days, what was there already
 * and is kept, and what moved.
 */
export function breakSaved(
  set: { dorm: DormId; startsOn: string; endsOn: string },
  { judged, withProof, moved }: FoundOnBreak,
): string {
  const { dorm, startsOn, endsOn } = set;
  const last = startsOn === endsOn ? "" : ` sampai ${dayWords(endsOn)}`;
  const said = [
    `Pembersihan ${DORM_NAMES[dorm]} diliburkan ${dayWords(startsOn)}${last}.`,
  ];
  if (judged > 0) {
    said.push(
      `${judged.toLocaleString("id-ID")} tugas yang sudah dinilai tetap tersimpan dengan nilainya.`,
    );
  }
  if (withProof > 0) {
    said.push(
      `Bukti ${withProof.toLocaleString("id-ID")} tugas tetap tersimpan, tetapi tidak dinilai.`,
    );
  }
  if (moved > 0) {
    said.push(
      `${moved.toLocaleString("id-ID")} pembersihan ulang dipindah ke hari pertama sesudah libur.`,
    );
  }
  return said.join(" ");
}

/** "Pembersihan libur: (alasan)", as staff and residents see it. */
export function dayOffWords(reason: string): string {
  return `Pembersihan libur: ${reason}`;
}

/** What a duty, a proof or a judgement on a day off answers. */
export function dayOffRefusal(reason: string) {
  return { ok: false, error: dayOffWords(reason) } as const;
}

/** What "Gabungkan" answers: the duties of today stay as they were. */
export function placesJoined(name: string): string {
  return `Kedua tempat digabung menjadi ${name}, berlaku mulai besok.`;
}

export function placeRemoved(name: string): string {
  return `Tempat ${name} dihapus.`;
}

export function placeRestored(name: string): string {
  return `Tempat ${name} dikembalikan.`;
}

export const JUDGED_NOT_CANCELLED = {
  ok: false,
  error: "Tugas yang sudah dinilai tidak dapat dibatalkan.",
} as const;

export const JUDGE_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak menilai pembersihan asrama.",
} as const;

export const ASSESSED_DUTY_NOT_FOUND = {
  ok: false,
  error: "Tugas tidak ditemukan. Muat ulang halaman.",
} as const;

export const RESULT_UNKNOWN = {
  ok: false,
  error: "Pilih Memenuhi atau Tidak memenuhi.",
} as const;

export const JUDGE_NOTE_NEEDED = {
  ok: false,
  error: "Tulis catatan bagian yang belum bersih.",
} as const;

export const CLEANING_NOTE_TOO_LONG = {
  ok: false,
  error: `Catatan paling banyak ${CLEANING_NOTE_MAX_LENGTH} huruf.`,
} as const;

export const JUDGED_TOO_EARLY = {
  ok: false,
  error: "Tugas ini belum dapat dinilai sebelum tanggalnya.",
} as const;

export const JUDGED_FIRST = {
  ok: false,
  error: "Tugas ini sudah dinilai oleh petugas lain. Muat ulang halaman.",
} as const;

/** What a kept judgement says, by its result. */
export const JUDGED_WORDS: Record<CleaningResult, string> = {
  met: "Dinilai memenuhi. Menunggu validasi Pengelola Asrama.",
  not_met: "Dinilai tidak memenuhi. Menunggu validasi Pengelola Asrama.",
};

export const VALIDATE_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak memvalidasi penilaian pembersihan asrama.",
} as const;

/**
 * Said of a duty that is no longer Dinilai BAM, as when it was sent back
 * first: the list it was pressed on is out of date.
 */
export const NOT_JUDGED_YET: StaleRefusal = {
  ok: false,
  error: "Tugas ini belum dinilai BAM. Muat ulang halaman.",
  stale: true,
};

/** Said of a duty validated first: the list it was pressed on is out of date. */
export const DECIDED_FIRST: StaleRefusal = {
  ok: false,
  error:
    "Penilaian ini sudah diputuskan oleh petugas lain. Muat ulang halaman.",
  stale: true,
};

export const SEND_BACK_REASON_NEEDED = {
  ok: false,
  error: `Tulis alasan penolakan minimal ${SEND_BACK_MIN_LETTERS} huruf.`,
} as const;

export const SEND_BACK_REASON_TOO_LONG = {
  ok: false,
  error: `Alasan penolakan paling banyak ${CLEANING_NOTE_MAX_LENGTH} huruf.`,
} as const;

export const SENT_BACK = "Penilaian dikembalikan ke BAM.";

export const VALIDATED_MET = "Divalidasi: +1 poin untuk kamar.";

/** What a validated Tidak memenuhi says, with the day of its repeat in words. */
export function validatedNotMet(repeatDay: string): string {
  return `Divalidasi: −1 poin. Pembersihan ulang dijadwalkan ${repeatDay}.`;
}

export const VALIDATED_WITHOUT_REPEAT =
  "Divalidasi: −1 poin. Pembersihan ulang tidak dijadwalkan karena tempat atau kamar sudah dihapus.";

export const PROOF_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengirim bukti pembersihan.",
} as const;

export const PROOF_NO_ROOM = {
  ok: false,
  error: "Anda belum tercatat di kamar mana pun.",
} as const;

/** What a proof answers for a duty that is not of the sender's room, or not there. */
export const PROOF_DUTY_NOT_FOUND = {
  ok: false,
  error: "Tugas pembersihan kamar Anda tidak ditemukan. Muat ulang halaman.",
} as const;

export const PROOF_NOT_TODAY = {
  ok: false,
  error: "Bukti pembersihan hanya dapat dikirim pada hari tugasnya.",
} as const;

export const PROOF_JUDGED = {
  ok: false,
  error:
    "Tugas ini sudah dinilai BAM, jadi bukti tidak dapat dikirim lagi. Muat ulang halaman.",
} as const;

export const BEFORE_PHOTO_FIRST = {
  ok: false,
  error: "Kirim Foto sebelum dulu, lalu Foto sesudah.",
} as const;

export const TICK_NOT_RESIDENT = {
  ok: false,
  error: "Centang hanya penghuni kamar ini. Muat ulang halaman.",
} as const;

export const PROOF_KEY_USED = {
  ok: false,
  error: "Foto ini sudah pernah terkirim. Muat ulang halaman.",
} as const;

/** What a kept photo of a proof answers, with the server's time of it. */
export function proofSentWords(
  side: "before" | "after",
  sentAt: string,
): string {
  const photo = side === "before" ? "Foto sebelum" : "Foto sesudah";
  return `${photo} terkirim ${sentAt}.`;
}

/** What a proof sent before the dorm's buka answers. */
export function proofNotOpen(hours: ProofHours) {
  return {
    ok: false,
    error: `Kirim bukti pembersihan dibuka pukul ${clockWords(hours.opensAt)} WIB.`,
  } as const;
}

/** What a proof sent after the dorm's tutup answers. */
export function proofClosed(hours: ProofHours) {
  return {
    ok: false,
    error: `Kirim bukti pembersihan sudah ditutup pukul ${clockWords(hours.closesAt)} WIB, jadi tidak ada yang tersimpan.`,
  } as const;
}

export const PROOF_HOURS_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengatur jam kirim bukti pembersihan.",
} as const;

/** What "Simpan jam" answers: the hours start on the next campus day. */
export function proofHoursSaved(day: string): string {
  return `Berlaku mulai besok, ${dayWords(day)}.`;
}

/** What Memenuhi answers for a duty whose room sent no photo after. */
export const NEEDS_AFTER_PHOTO = {
  ok: false,
  error:
    "Kamar ini belum mengirim foto sesudah, jadi tugas ini hanya dapat dinilai Tidak memenuhi.",
} as const;
