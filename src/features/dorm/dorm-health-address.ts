import { DORM_IDS, type DormId } from "@/dorms/dorms";
import {
  CATEGORY_CHOICES,
  FILTER_ILLNESSES,
  ILLNESS_CHOICES,
} from "@/health-notes/filter-choices";
import { FITNESS_CATEGORIES } from "@/health-notes/fitness-ids";
import type { SickFilters } from "@/health-notes/sick-list";
import { firstParam, type SearchParams } from "@/ui/search-params";
import { searchText } from "@/ui/search-text";
import {
  DORM_HEALTH_STATUSES,
  type DormHealthStatus,
} from "./dorm-health-status-ids";

/*
 * The address of Asrama > Kesehatan and what it asks the list "Mahasiswa
 * asrama yang sakit" for. Read by the screen parts in the browser, so
 * nothing here may take from the database code.
 */

export const DORM_HEALTH_ADDRESS = "/asrama/sehat";

export interface DormHealthParams extends SickFilters {
  dorm: DormId | "all";
  /**
   * Only the residents with a mark "Potensi kesehatan mental": a choice
   * of the illness filter, offered and heeded only for who reads marks.
   */
  markOnly: boolean;
  /** The filter "Status": one of the six, "none" for Belum diisi, or every one. */
  status: DormHealthStatus | "none" | "all";
}

/** How the address names the choice "Potensi kesehatan mental" of the illness filter. */
export const MARK_CHOICE = "potensi-mental";

/** Each status of the filter "Status" as the address names it. */
export const STATUS_CHOICES: Record<DormHealthStatus, string> = {
  recovered: "sembuh",
  self_care: "rawat-mandiri",
  dorm_isolation: "isolasi-asrama",
  clinic_isolation: "isolasi-poliklinik",
  health_centre_inpatient: "rawat-inap-puskesmas",
  hospital_inpatient: "rawat-inap-rumah-sakit",
};

/** How the address names "Belum diisi" of the filter "Status". */
export const NO_STATUS_CHOICE = "belum-diisi";

export const DORM_HEALTH_START: DormHealthParams = {
  query: "",
  dorm: "all",
  category: "all",
  illness: "all",
  markOnly: false,
  status: "all",
  page: 1,
};

const PAGE = /^[1-9]\d{0,5}$/;

function dormNamed(sent: string): DormId | "all" {
  return DORM_IDS.find((dorm) => dorm === sent) ?? "all";
}

function categoryNamed(sent: string): DormHealthParams["category"] {
  const named = FITNESS_CATEGORIES.find(
    (each) => CATEGORY_CHOICES[each] === sent,
  );
  return named ?? "all";
}

function illnessNamed(sent: string): DormHealthParams["illness"] {
  const named = FILTER_ILLNESSES.find((each) => ILLNESS_CHOICES[each] === sent);
  return named ?? "all";
}

function statusNamed(sent: string): DormHealthParams["status"] {
  if (sent === NO_STATUS_CHOICE) return "none";
  const named = DORM_HEALTH_STATUSES.find(
    (each) => STATUS_CHOICES[each] === sent,
  );
  return named ?? "all";
}

/** How the address names a choice of the filter "Status", or "" for every one. */
export function statusChoice(status: DormHealthParams["status"]): string {
  if (status === "all") return "";
  if (status === "none") return NO_STATUS_CHOICE;
  return STATUS_CHOICES[status];
}

/**
 * What the address asks the list for. Nothing in an address is trusted:
 * a part that is not understood counts as not chosen, and a text too
 * long to search for is left out.
 */
export function readDormHealthParams(params: SearchParams): DormHealthParams {
  const page = firstParam(params.hal);
  return {
    query: searchText(firstParam(params.cari)) ?? "",
    dorm: dormNamed(firstParam(params.asrama)),
    category: categoryNamed(firstParam(params.kategori)),
    illness: illnessNamed(firstParam(params.riwayat)),
    markOnly: firstParam(params.riwayat) === MARK_CHOICE,
    status: statusNamed(firstParam(params.status)),
    page: PAGE.test(page) ? Number(page) : 1,
  };
}

/** Parts of an address, each its name and value. */
export type AddressParts = [string, string][];

/** The address of the tab with these parts. */
export function tabAddress(parts: AddressParts): string {
  const text = new URLSearchParams(parts).toString();
  if (text === "") return DORM_HEALTH_ADDRESS;
  return `${DORM_HEALTH_ADDRESS}?${text}`;
}

/**
 * The parts of the address these choices take. What is not chosen is
 * left out, and so is the first page.
 */
export function dormHealthParts(params: DormHealthParams): AddressParts {
  const search = new URLSearchParams();
  if (params.query !== "") search.set("cari", params.query);
  if (params.dorm !== "all") search.set("asrama", params.dorm);
  if (params.category !== "all") {
    search.set("kategori", CATEGORY_CHOICES[params.category]);
  }
  if (params.illness !== "all") {
    search.set("riwayat", ILLNESS_CHOICES[params.illness]);
  }
  if (params.markOnly) search.set("riwayat", MARK_CHOICE);
  if (params.status !== "all")
    search.set("status", statusChoice(params.status));
  if (params.page > 1) search.set("hal", String(params.page));
  return [...search];
}

/**
 * The address of the tab with these choices. `keep` holds the parts of
 * "Riwayat perawatan" lower on the tab, which a new choice here keeps.
 */
export function dormHealthAddress(
  params: DormHealthParams,
  keep: AddressParts = [],
): string {
  return tabAddress([...dormHealthParts(params), ...keep]);
}
