/*
 * What "Ganti" of "Komandan lantai" answers. Read by the screen parts in
 * the browser, so nothing here may take from the database code.
 */

export const CHOICE_INCOMPLETE = {
  ok: false,
  error: "Formulir ini tidak lengkap. Muat ulang halaman, lalu pilih lagi.",
} as const;

/** What a choice answers to an account that may not change commander rooms. */
export const NOT_COMMANDER_CHANGER = {
  ok: false,
  error:
    "Kamar komandan lantai hanya dapat diganti oleh BAM - Kabid Sisfo, BAM - Kordum, dan Pengelola Asrama.",
} as const;

/**
 * What a choice answers to an account that may change commander rooms
 * only in the dorm it lives in, for a floor of another dorm.
 */
export const NOT_OWN_DORM_COMMANDERS = {
  ok: false,
  error:
    "Anda hanya dapat mengganti kamar komandan lantai di asrama tempat Anda tinggal pada tanggal tersebut.",
} as const;

export const PAST_DAY = {
  ok: false,
  error:
    "Kamar komandan lantai pada tanggal yang sudah lewat tidak dapat diganti.",
} as const;

/** What a choice answers for a room that is not one with residents on the floor. */
export const NOT_A_FLOOR_ROOM = {
  ok: false,
  error: "Kamar ini tidak berpenghuni di lantai tersebut. Muat ulang halaman.",
} as const;
