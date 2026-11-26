/*
 * What reporting out of the dorm answers. Read by the screen parts in
 * the browser, so nothing here may take from the database code.
 */

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const NEEDS_NO_DEPARTURE = refusal(
  "ITMK tidak perlu lapor keluar asrama.",
);

export const DEPARTURE_NOT_A_RESIDENT = refusal(
  "Lapor keluar hanya untuk mahasiswa yang tinggal di asrama.",
);

export const DEPARTURE_NOT_APPROVED = refusal(
  "Lapor keluar hanya untuk izin yang disetujui.",
);

/** What a report of leaving answers after the return time. */
export const DEPARTURE_CLOSED = refusal(
  "Lapor keluar untuk izin ini sudah ditutup karena waktu kembali sudah lewat.",
);

/** What a second report of leaving of the same leave answers. */
export const DEPARTURE_ALREADY_SENT = refusal(
  "Anda sudah lapor keluar untuk izin ini, jadi foto ini tidak disimpan. Muat ulang halaman.",
);

/** What a report answers when its key is that of a report of another leave. */
export const DEPARTURE_KEY_USED = refusal(
  "Laporan ini sudah pernah terkirim. Muat ulang halaman, lalu periksa Riwayat izin saya.",
);

/** What a report of leaving answers before "Lapor keluar asrama" opens. */
export function departureNotOpen(opens: string) {
  return refusal(`Lapor keluar dibuka ${opens}.`);
}

/** What a kept report of leaving answers, with the server's time of it. */
export function departureSentWords(sentAt: string): string {
  return `Laporan keluar terkirim ${sentAt}.`;
}

export const DEPARTURE_NOT_ALLOWED = refusal(
  "Anda tidak berhak melapor keluar asrama.",
);

/** What the return says, and the server answers, before a report of leaving. */
export const DEPARTURE_FIRST_WORDS = "Lapor keluar dulu sebelum lapor kembali.";

export const RETURN_NEEDS_DEPARTURE = refusal(DEPARTURE_FIRST_WORDS);
