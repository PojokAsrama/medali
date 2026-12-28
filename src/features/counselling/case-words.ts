import type { CaseStatus } from "./case-ids";

/* The words of the counselling status on "Daftar mahasiswa". */

export const CASE_STATUS_WORDS: Record<CaseStatus, string> = {
  open: "Open",
  closed: "Closed",
};

export const CASE_NOT_ALLOWED =
  "Anda tidak memiliki hak untuk mengubah status konseling ini.";

export const CASE_CHANGED_SINCE =
  "Status konseling mahasiswa ini sudah diubah lebih dulu. Daftar ini menampilkan status terbaru.";

export function closeQuestion(name: string): string {
  return `Tutup sesi konseling ${name}? Statusnya menjadi Closed.`;
}

export function reopenQuestion(name: string): string {
  return `Buka kembali sesi konseling ${name}? Statusnya menjadi Open.`;
}

export function caseClosed(name: string): string {
  return `Sesi konseling ${name} ditutup.`;
}

export function caseReopened(name: string): string {
  return `Sesi konseling ${name} dibuka kembali.`;
}

export function stillScheduled(name: string): string {
  return `Sesi konseling ${name} belum dapat ditutup karena masih ada jadwal aktif. Selesaikan atau batalkan jadwalnya dulu, lalu coba lagi.`;
}
