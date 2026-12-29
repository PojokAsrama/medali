/*
 * What "Hapus" on "Mahasiswa asrama yang sakit" asks and answers, in the
 * words the screen shows. Read by the screen parts in the browser, so
 * nothing here may take from the database code.
 */

export const NOT_ALLOWED_TO_REMOVE_NOTES = {
  ok: false,
  error:
    "Anda tidak berhak menghapus catatan kesehatan. Catatan dihapus oleh Pengelola Asrama, Kepala Unit, dan BAM - Kesehatan.",
} as const;

export const NOTES_ALREADY_REMOVED = {
  ok: false,
  error: "Catatan kesehatan mahasiswa ini sudah dihapus. Muat ulang halaman.",
} as const;

/** The question asked before a resident's notes are removed. */
export function removeNotesQuestion(name: string): string {
  return `Hapus semua catatan kesehatan, status, dan riwayat perawatan ${name}? Semuanya tidak akan tampil lagi.`;
}

/** What a removal says: whose notes and status are gone. */
export function notesRemovedMessage(name: string): string {
  return `Catatan kesehatan, status, dan riwayat perawatan ${name} dihapus.`;
}
