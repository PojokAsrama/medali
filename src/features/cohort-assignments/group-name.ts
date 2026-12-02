/** The longest name a group may be given. */
export const GROUP_NAME_MAX = 40;

export const NAME_MISSING = "Isi nama kelompok.";

export const NAME_TOO_LONG = `Nama kelompok paling banyak ${GROUP_NAME_MAX} karakter. Persingkat namanya.`;

export const NAME_TAKEN =
  "Nama ini sudah dipakai kelompok lain pada angkatan ini. Pilih nama lain.";

/** What two names that count as the same have alike: blanks and case aside. */
export function nameKey(name: string): string {
  return name.trim().toLocaleLowerCase("id-ID");
}

function sameName(one: string, other: string): boolean {
  return nameKey(one) === nameKey(other);
}

/**
 * What is wrong with a name for a group, or null when it may be saved.
 * The blanks around it do not count. `takenNames` are the names the other
 * groups of the angkatan are shown by; a name is taken in any letter case.
 */
export function nameProblem(name: string, takenNames: string[]): string | null {
  const trimmed = name.trim();
  if (trimmed === "") return NAME_MISSING;
  if (trimmed.length > GROUP_NAME_MAX) return NAME_TOO_LONG;
  if (takenNames.some((taken) => sameName(taken, trimmed))) return NAME_TAKEN;
  return null;
}
