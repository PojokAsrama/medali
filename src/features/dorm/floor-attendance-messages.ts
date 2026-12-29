/*
 * What "Presensi lantai" answers. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/**
 * What a save answers for an activity not of Kategori Ibadah to an
 * account that is not a floor commander of that floor and may not fill
 * it as staff, BAM - Kerohanian among them.
 */
export const FLOOR_CLOSED = {
  ok: false,
  error: "Presensi lantai ini belum dibuka di MEDALI. Isi di web BAM.",
} as const;

export const NOT_FLOOR_COMMANDER = {
  ok: false,
  error: "Presensi lantai ini hanya diisi oleh komandan lantainya.",
} as const;

/**
 * What a save answers for an activity of Kategori Ibadah to an account
 * that may not fill those, the floor commander among them.
 */
export const NOT_MEAL_FILLER = {
  ok: false,
  error:
    "Presensi makan ini hanya diisi oleh BAM - Konsumsi dan petugasnya hari ini.",
} as const;

export const NOT_WORSHIP_FILLER = {
  ok: false,
  error: "Presensi kegiatan ibadah ini hanya diisi oleh BAM - Kerohanian.",
} as const;

/** What a save answers for an activity whose attendance BAM counts. */
export const NOT_BY_COMMANDERS = {
  ok: false,
  error: "Presensi kegiatan ini tidak diisi per lantai. Muat ulang halaman.",
} as const;

/**
 * What a save answers when the floor kept is not the one the form was
 * opened on: someone else saved it in between, or the form was sent twice.
 */
export const FLOOR_CHANGED = {
  ok: false,
  error: "Presensi sudah diubah orang lain. Muat ulang.",
} as const;

/** What a save answers on a day other than the activity's. */
export const NOT_ITS_DAY = {
  ok: false,
  error: "Presensi lantai hanya dapat diisi pada tanggal kegiatan.",
} as const;

export const FLOOR_NOT_STARTED_WORDS =
  "Presensi lantai dibuka setelah kegiatan dimulai.";

export const FLOOR_NOT_STARTED = {
  ok: false,
  error: FLOOR_NOT_STARTED_WORDS,
} as const;

/**
 * What a save answers for Haid or Mandi wajib where the activity does not
 * allow it, or for a resident of the other dorm.
 */
export const REASON_NOT_ALLOWED = {
  ok: false,
  error:
    "Haid atau Mandi wajib tidak dapat dipilih untuk penghuni ini pada kegiatan ini. Muat ulang halaman.",
} as const;

/** What a save answers for a Mandi wajib beyond the month's limit. */
export const GHUSL_USED_UP = {
  ok: false,
  error:
    "Mandi wajib sudah dipakai 2 kali bulan ini oleh penghuni yang dipilih. Pilih kehadiran lain.",
} as const;
