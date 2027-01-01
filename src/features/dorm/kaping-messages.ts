export const KAPING_NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak mengatur jadwal Kaping.",
} as const;
export const KAPING_START_BAD = {
  ok: false,
  error: "Pilih tanggal mulai hari ini atau sesudahnya, paling jauh setahun.",
} as const;
export const KI_NEEDS_DAYS = {
  ok: false,
  error: "Pilih paling sedikit satu hari untuk setiap Kaping KI.",
} as const;
export const KAPING_TEAMS_CHANGED = {
  ok: false,
  error:
    "Tim Kaping baru saja berubah, jadi belum ada yang disimpan. Periksa lagi, lalu simpan ulang.",
} as const;
export const KAPING_NOTHING_CHANGED = {
  ok: false,
  error: "Belum ada tim yang diubah.",
} as const;
export const KAPING_NOT_UNDERSTOOD = {
  ok: false,
  error: "Pilihan tim tidak dikenali. Muat ulang halaman.",
} as const;
export const KAPING_DAY_BAD = {
  ok: false,
  error: "Tim hanya bisa diganti untuk hari ini atau sesudahnya.",
} as const;
export const KAPING_DAY_CHANGED = {
  ok: false,
  error: "Tim tanggal ini baru saja berubah. Periksa lagi, lalu simpan ulang.",
} as const;
