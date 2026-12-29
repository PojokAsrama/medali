import { firstParam, type SearchParams } from "@/ui/search-params";
import { searchText } from "@/ui/search-text";
import { type AddressParts, tabAddress } from "./dorm-health-address";
import { DORM_HEALTH_STATUS_WORDS } from "./dorm-health-status-ids";

/*
 * What the address of Asrama > Kesehatan asks "Riwayat perawatan" for.
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** The places of the filter, in the order they are offered. */
export const CARE_PLACES = [
  "hospital_inpatient",
  "health_centre_inpatient",
  "clinic_isolation",
  "dorm_isolation",
  "accessible_room",
  "self_care",
] as const;

/** A place of the filter: a status, with the difabel rooms apart from Isolasi Asrama. */
export type CarePlace = (typeof CARE_PLACES)[number];

export const CARE_PLACE_WORDS: Record<CarePlace, string> = {
  hospital_inpatient: DORM_HEALTH_STATUS_WORDS.hospital_inpatient,
  health_centre_inpatient: DORM_HEALTH_STATUS_WORDS.health_centre_inpatient,
  clinic_isolation: DORM_HEALTH_STATUS_WORDS.clinic_isolation,
  dorm_isolation: DORM_HEALTH_STATUS_WORDS.dorm_isolation,
  accessible_room: "Ruang difabel",
  self_care: DORM_HEALTH_STATUS_WORDS.self_care,
};

/** Each place as the address names it. */
export const PLACE_CHOICES: Record<CarePlace, string> = {
  hospital_inpatient: "rumah-sakit",
  health_centre_inpatient: "puskesmas",
  clinic_isolation: "poliklinik",
  dorm_isolation: "isolasi-asrama",
  accessible_room: "ruang-difabel",
  self_care: "rawat-mandiri",
};

export interface CareHistoryParams {
  query: string;
  place: CarePlace | "all";
  page: number;
}

export const CARE_HISTORY_START: CareHistoryParams = {
  query: "",
  place: "all",
  page: 1,
};

const PAGE = /^[1-9]\d{0,5}$/;

/** Nothing in an address is trusted: what is not understood counts as not chosen. */
export function readCareHistoryParams(params: SearchParams): CareHistoryParams {
  const sent = firstParam(params.tempat);
  const page = firstParam(params.halrawat);
  return {
    query: searchText(firstParam(params.carirawat)) ?? "",
    place: CARE_PLACES.find((each) => PLACE_CHOICES[each] === sent) ?? "all",
    page: PAGE.test(page) ? Number(page) : 1,
  };
}

/** The parts of the address these choices take; what is not chosen is left out. */
export function careHistoryParts(params: CareHistoryParams): AddressParts {
  const search = new URLSearchParams();
  if (params.query !== "") search.set("carirawat", params.query);
  if (params.place !== "all") search.set("tempat", PLACE_CHOICES[params.place]);
  if (params.page > 1) search.set("halrawat", String(params.page));
  return [...search];
}

/**
 * The address of the tab with these choices. `keep` holds the parts of
 * "Mahasiswa asrama yang sakit" above, which a new choice here keeps.
 */
export function careHistoryAddress(
  params: CareHistoryParams,
  keep: AddressParts = [],
): string {
  return tabAddress([...keep, ...careHistoryParts(params)]);
}
