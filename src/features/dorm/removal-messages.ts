/*
 * What "Hapus (salah input)" of a dorm violation answers. Read by the
 * screen parts in the browser, so nothing here may take from the
 * database code.
 */

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const REMOVE_NOT_ALLOWED = refusal(
  "Anda tidak berhak menghapus pelanggaran ini. Pelanggaran salah input dihapus oleh BAM yang mencatatnya pada hari pengumuman, atau oleh BAM - KI dan BAM - Kabid Sisfo dalam 7 hari sejak diumumkan.",
);

/** A violation that is not there, not seen, not announced yet, or cancelled. */
export const REMOVED_NOT_FOUND = refusal(
  "Pelanggaran ini tidak ditemukan di pengumuman. Muat ulang halaman.",
);

export const ALREADY_REMOVED = refusal(
  "Pelanggaran ini sudah dihapus. Muat ulang halaman.",
);

export const REDUCED_NOT_REMOVED = refusal(
  "Pelanggaran yang sudah dikurangi Pengelola Asrama tidak dapat dihapus.",
);

export const CLEARED_NOT_REMOVED = refusal(
  "Pelanggaran yang sudah diputihkan tidak dapat dihapus. Batalkan pemutihannya dulu bila memang salah input.",
);

export const REMOVAL_TOO_LATE = refusal(
  "Batas waktu menghapus pelanggaran ini sudah lewat. Pencatat dapat menghapus pada hari pengumuman; BAM - KI dan BAM - Kabid Sisfo dalam 7 hari sejak diumumkan.",
);

export const COUNTED_IN_LETTER = refusal(
  "Pelanggaran ini sudah dihitung dalam SP yang terbit, jadi tidak dapat dihapus.",
);
