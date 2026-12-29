import { firstParam, type SearchParams } from "@/ui/search-params";

export const ANNOUNCEMENTS_ADDRESS = "/pengumuman";

const PAGE_PARAM = "halaman";
const WHOLE_NUMBER = /^[1-9]\d{0,5}$/;

/** The page of the list the address asks for, the first when it names none. */
export function readPosterPageParam(params: SearchParams): number {
  const asked = firstParam(params[PAGE_PARAM]);
  return WHOLE_NUMBER.test(asked) ? Number(asked) : 1;
}

export function posterPageAddress(page: number): string {
  if (page === 1) return ANNOUNCEMENTS_ADDRESS;
  return `${ANNOUNCEMENTS_ADDRESS}?${PAGE_PARAM}=${page}`;
}
