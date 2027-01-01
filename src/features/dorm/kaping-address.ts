import { isMonth, monthOfDay } from "@/academic-periods/month-grid";
import { firstParam, type SearchParams } from "@/ui/search-params";

export const KAPING_ADDRESS = "/asrama/kaping";

/** The month the address asks for; the one of today when it is not understood. */
export function readKapingMonth(params: SearchParams, today: string): string {
  const sent = firstParam(params.bulan);
  return isMonth(sent) ? sent : monthOfDay(today);
}

export function kapingAddress(month: string): string {
  return `${KAPING_ADDRESS}?bulan=${month}`;
}
