const STAGE = /^[1-4]$/;
/** Far above any real one, and short enough for the database. */
const ROUND = /^\d{1,3}$/;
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

/**
 * The round a form or an address names, 0 for the penetapan and from 1
 * for a regrouping, or null for a text that names none.
 */
export function roundOf(sent: string): number | null {
  return ROUND.test(sent) ? Number(sent) : null;
}
