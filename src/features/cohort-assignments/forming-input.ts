const YEAR = /^\d{4}$/;
/** Short enough to fit the number the database keeps for a version. */
const VERSION = /^\d{1,9}$/;

/** The angkatan a form names, or null for a text that names none. */
export function cohortYearOf(sent: string): number | null {
  return YEAR.test(sent) ? Number(sent) : null;
}

/** The version a form names, or null for a text that names none. */
export function versionOf(sent: string): number | null {
  return VERSION.test(sent) ? Number(sent) : null;
}
