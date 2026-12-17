const STAGE = /^[1-4]$/;
/** Short enough to fit the number the database keeps for a version. */
const VERSION = /^\d{1,9}$/;

/**
 * The Tahapan a form names, 1 for Penanaman to 4 for Pematangan, or null
 * for a text that names none.
 */
export function stageOf(sent: string): number | null {
  return STAGE.test(sent) ? Number(sent) : null;
}

/** The version a form names, or null for a text that names none. */
export function versionOf(sent: string): number | null {
  return VERSION.test(sent) ? Number(sent) : null;
}
