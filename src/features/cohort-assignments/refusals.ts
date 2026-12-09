/** What a step answers to a role without the right to prepare a penetapan. */
export const NOT_ALLOWED = {
  ok: false,
  error: "Anda tidak berhak menyiapkan penetapan angkatan baru.",
} as const;

/** What "Tetapkan" and "Batalkan penetapan" answer to any role but Kepala Unit. */
export const NOT_ALLOWED_TO_FIX = {
  ok: false,
  error:
    "Anda tidak berhak menetapkan atau membatalkan penetapan angkatan baru.",
} as const;

/** What a save made from an older draft is told. The latest is then shown. */
export const DRAFT_CHANGED = {
  ok: false,
  error:
    "Draf sudah diubah orang lain. Draf terbaru sekarang ditampilkan, periksa lalu ulangi perubahan Anda.",
} as const;

export const ALREADY_FIXED = {
  ok: false,
  error: "Tahapan ini sudah ditetapkan, sehingga tidak bisa diubah lagi.",
} as const;

/** What a cancel is told for a Tahapan that is not fixed. */
export const NOT_FIXED = {
  ok: false,
  error: "Tahapan ini belum ditetapkan, sehingga tidak ada yang dibatalkan.",
} as const;

/** What a change is told for a Tahapan whose groups are not formed. */
export const NO_DRAFT = {
  ok: false,
  error: "Kelompok tahapan ini belum dibentuk. Bentuk kelompok lebih dulu.",
} as const;

/** What a change is told for a group that is not of the draft. */
export const GROUP_NOT_IN_DRAFT = {
  ok: false,
  error:
    "Kelompok ini tidak ada pada draf. Muat ulang halaman, lalu coba lagi.",
} as const;

/** What a form is told when it was not sent by the tab as it is. */
export const NOT_UNDERSTOOD = {
  ok: false,
  error: "Data yang dikirim tidak lengkap. Muat ulang halaman, lalu coba lagi.",
} as const;

/** What the row of a group with members says beside "Hapus", which is off. */
export const MOVE_MEMBERS_FIRST = "Pindahkan dulu anggotanya.";

/** What "Hapus" is told for a group that still has members. */
export const STILL_HAS_MEMBERS = {
  ok: false,
  error: `Kelompok ini masih punya anggota. ${MOVE_MEMBERS_FIRST}`,
} as const;

/** What a change is told while no academic period runs. */
export const NO_RUNNING_PERIOD = {
  ok: false,
  error:
    "Belum ada periode akademik berjalan, sehingga penetapan belum bisa dimulai.",
} as const;

/**
 * What "Tambah anggota" and "Pindahkan ke…" are told for a student of
 * another angkatan than the group: a group holds one angkatan.
 */
export const OTHER_COHORT = {
  ok: false,
  error: "Angkatan mahasiswa berbeda dengan angkatan kelompok.",
} as const;
