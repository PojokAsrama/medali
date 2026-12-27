/*
 * What "Putihkan (advokasi diterima)" of a dorm violation and its undoing
 * answer. Read by the screen parts in the browser, so nothing here may
 * take from the database code.
 */

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const CLEAR_NOT_ALLOWED = refusal(
  "Anda tidak berhak memutihkan pelanggaran atau membatalkannya. Keduanya dilakukan oleh Pengelola Asrama, BAM - KI, dan BAM - Kabid Sisfo.",
);

/** A violation that is not there, not seen, not announced yet, cancelled or removed. */
export const CLEARED_NOT_FOUND = refusal(
  "Pelanggaran ini tidak ditemukan di pengumuman. Muat ulang halaman.",
);

export const ONLY_FROM_FILE = refusal(
  "Hanya pelanggaran dari berkas BAM yang dapat diputihkan. Advokasi pelanggaran lain diputuskan di Medali.",
);

export const ALREADY_CLEARED = refusal(
  "Pelanggaran ini sudah diputihkan. Muat ulang halaman.",
);

export const REDUCED_NOT_CLEARED = refusal(
  "Pelanggaran ini sudah dikurangi Pengelola Asrama, jadi tidak perlu diputihkan.",
);

export const CLEARING_ALREADY_UNDONE = refusal(
  "Pemutihan ini sudah dibatalkan. Muat ulang halaman.",
);
