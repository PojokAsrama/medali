import { idParam, type SearchParams } from "@/ui/search-params";
import { EVALUATION_ADDRESS } from "./schedule-address";

/*
 * The semester of "Rekap Evaluasi Konseling" in the address of Konseling.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

const RECAP_PARAM = "evaluasi";

/** The tab "Evaluasi" with the recap of a semester. */
export function evaluationRecapAddress(periodId: string): string {
  const search = new URLSearchParams({ [RECAP_PARAM]: periodId });
  return `${EVALUATION_ADDRESS}?${search}`;
}

/** The semester the address asks the recap for, or null for the running one. */
export function readRecapPeriod(params: SearchParams): string | null {
  return idParam(params[RECAP_PARAM]);
}
