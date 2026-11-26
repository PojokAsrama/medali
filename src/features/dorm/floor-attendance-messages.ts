/*
 * What "Presensi lantai" answers. Read by the screen parts in the
 * browser, so nothing here may take from the database code.
 */

/**
 * What a save answers to an account that is not a floor commander of
 * that floor, BAM among them.
 */
export const NOT_FLOOR_COMMANDER = {
  ok: false,
  error: "Presensi lantai ini hanya diisi oleh komandan lantainya.",
} as const;

/** What a save answers for an activity whose attendance BAM counts. */
export const NOT_BY_COMMANDERS = {
  ok: false,
  error:
    "Presensi kegiatan ini tidak diisi oleh komandan lantai. Muat ulang halaman.",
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
