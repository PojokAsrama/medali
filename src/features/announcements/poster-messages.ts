/* What saving a poster answers. Read by the form in the browser too. */

function refusal(error: string) {
  return { ok: false, error } as const;
}

export const POSTER_ADDED = "Poster disimpan.";
export const POSTER_CHANGED = "Perubahan poster disimpan.";
export const POSTER_REMOVED = "Poster dihapus.";

export const NOT_ALLOWED = refusal("Anda tidak berhak mengelola pengumuman.");
export const POSTER_GONE = refusal(
  "Poster ini sudah tidak ada. Muat ulang halaman.",
);
export const POSTER_OUT_OF_DATE = refusal(
  "Poster ini baru saja diubah orang lain. Muat ulang halaman, lalu ubah lagi.",
);
export const KEPT_OTHERWISE = refusal(
  "Poster ini sudah tersimpan dari pengiriman sebelumnya, tanpa perubahan terakhir. Muat ulang halaman, lalu tekan Ubah pada poster itu.",
);
export const NO_STORAGE = refusal(
  "Penyimpanan berkas belum diatur, sehingga poster tidak dapat disimpan.",
);
export const PICTURE_NOT_KEPT = refusal(
  "Gambar tidak dapat disimpan. Coba lagi beberapa saat lagi.",
);
/** Said when a form did not reach the server, or no answer came back. */
export const SEND_FAILED =
  "Belum pasti tersimpan karena koneksi terputus. Periksa koneksi internet, lalu tekan Simpan lagi.";
