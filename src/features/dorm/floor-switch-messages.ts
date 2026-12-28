export const SWITCH_INCOMPLETE = {
  ok: false,
  error: "Pilih lantai dan tanggal mulai, lalu coba lagi.",
} as const;

export const NOT_SWITCHER = {
  ok: false,
  error: "Anda tidak dapat mengubah saklar presensi lantai.",
} as const;

export const PAST_OPENING = {
  ok: false,
  error: "Tanggal mulai paling awal hari ini.",
} as const;
