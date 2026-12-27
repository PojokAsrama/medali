import { CARE_ROOM_NAME_MAX } from "./care-room-ids";

/*
 * What a change of the list "Ruang perawatan" answers, in the words the
 * screen shows. Read by the screen parts in the browser, so nothing here
 * may take from the database code.
 */

export const NOT_ALLOWED_TO_KEEP_ROOMS = {
  ok: false,
  error:
    "Anda tidak berhak mengatur ruang perawatan. Ruang diatur oleh Kepala Unit dan Pengelola Asrama.",
} as const;

export const ROOM_NAME_REFUSED = {
  ok: false,
  error: `Isi nama ruang, paling banyak ${CARE_ROOM_NAME_MAX} huruf.`,
} as const;

export const ROOM_KIND_REFUSED = {
  ok: false,
  error: "Pilih jenis ruang Isolasi atau Difabel.",
} as const;

export const ROOM_NAME_TAKEN = {
  ok: false,
  error: "Nama ruang ini sudah ada. Pakai nama lain.",
} as const;

export const ROOM_GONE = {
  ok: false,
  error: "Ruang ini sudah tidak ada di daftar. Muat ulang halaman.",
} as const;

export const ROOM_OCCUPIED = {
  ok: false,
  error:
    "Ruang ini masih ditempati. Ubah dulu status penghuninya, lalu hapus ruangnya.",
} as const;

export const ROOM_NOT_CHOSEN = {
  ok: false,
  error: "Pilih ruang untuk Isolasi Asrama.",
} as const;

export function roomAddedMessage(name: string): string {
  return `${name} ditambahkan ke daftar ruang.`;
}

export function removeRoomQuestion(name: string): string {
  return `Hapus ${name} dari daftar ruang? Riwayat perawatan di ruang ini tetap tersimpan.`;
}

export function roomRemovedMessage(name: string): string {
  return `${name} dihapus dari daftar ruang.`;
}
