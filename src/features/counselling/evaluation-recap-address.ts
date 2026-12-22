import { idParam, type SearchParams } from "@/ui/search-params";
import { EVALUATION_ADDRESS } from "./schedule-address";

/*
 * The semester of "Rekap Evaluasi Konseling" in the address of Konseling.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

const RECAP_PARAM = "evaluasi";
const COUNSELLOR_PARAM = "konselor";

/** The tab "Evaluasi" with the recap of a semester, of all Konselor or of one. */
export function evaluationRecapAddress(
  periodId: string,
  counsellorId: string | null = null,
): string {
  const search = new URLSearchParams({ [RECAP_PARAM]: periodId });
  if (counsellorId !== null) search.set(COUNSELLOR_PARAM, counsellorId);
  return `${EVALUATION_ADDRESS}?${search}`;
}

/** The Konselor the address asks the recap for, or null for all of them. */
export function readRecapCounsellor(params: SearchParams): string | null {
  return idParam(params[COUNSELLOR_PARAM]);
}

/** The semester the address asks the recap for, or null for the running one. */
export function readRecapPeriod(params: SearchParams): string | null {
  return idParam(params[RECAP_PARAM]);
}
