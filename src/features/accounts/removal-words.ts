/** What "Hapus" asks before it removes an account. */
export function removalQuestion(
  name: string,
  roles: string,
  isBehind: boolean,
): string {
  const question = `Hapus akun ${name} (${roles})? Akun tidak bisa lagi masuk. Data yang pernah dicatat tetap tersimpan.`;
  if (!isBehind) return question;
  return `${question}\n\nPerhatian: ${name} masih pengasuh kelompok lama yang daftar hadirnya belum lengkap. Bila akun dihapus, daftar hadir itu tidak bisa diisi lagi dan perombakannya tidak bisa dibatalkan.`;
}
