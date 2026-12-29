import { firstParam, type SearchParams } from "@/ui/search-params";
import { PUBLISHED_ADDRESS } from "./schedule-address";

/*
 * The page of "Daftar Mahasiswa yang Dipublikasikan" in the address.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

const PAGE = /^[1-9]\d{0,5}$/;

/** The page the address asks for: the first for anything else. */
export function readPublishedPage(params: SearchParams): number {
  const page = firstParam(params.hal);
  return PAGE.test(page) ? Number(page) : 1;
}

/** The address of a page of the list; the first page has none. */
export function publishedAddress(page: number): string {
  if (page <= 1) return PUBLISHED_ADDRESS;
  return `${PUBLISHED_ADDRESS}?hal=${page}`;
}
