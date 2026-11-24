import { firstParam, type SearchParams } from "@/ui/search-params";
import { pageOf } from "./violation-address";

export const DASHBOARD_ADDRESS = "/asrama/dash";

/**
 * The address of Dashboard asrama on a page of Kehadiran kegiatan and a
 * page of "Mahasiswa asrama yang sedang sakit"; first pages are left out.
 */
export function dashboardAddress(page: number, sickPage = 1): string {
  const params = new URLSearchParams();
  if (page > 1) params.set("hal", String(page));
  if (sickPage > 1) params.set("sakit", String(sickPage));
  const search = params.toString();
  if (search === "") return DASHBOARD_ADDRESS;
  return `${DASHBOARD_ADDRESS}?${search}`;
}

/** The page of "Mahasiswa asrama yang sedang sakit" an address asks for, or the first. */
export function sickPageOf(params: SearchParams): number {
  return pageOf(firstParam(params.sakit));
}
