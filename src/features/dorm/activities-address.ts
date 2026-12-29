import { isDay } from "@/db/is-day";
import { isUuid } from "@/db/is-uuid";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  commanderDormOf,
} from "@/dorms/floor-commanders";
import { WORSHIP_GROUPS, type WorshipGroup } from "@/dorms/worship-groups";
import { firstParam, type SearchParams } from "@/ui/search-params";

export const ACTIVITIES_ADDRESS = "/asrama/kegiatan";

/**
 * The lists of Kegiatan asrama, as the address names them. Komandan
 * lantai is only for the roles that may see the commander rooms.
 */
export const ACTIVITY_VIEWS = [
  "harian",
  "mingguan",
  "rutin",
  "nonrutin",
  "komandan",
  "petugas",
  "konsumsi",
] as const;

export type ActivityView = (typeof ACTIVITY_VIEWS)[number];

export const VIEW_WORDS: Record<ActivityView, string> = {
  harian: "Jadwal harian",
  mingguan: "Mingguan",
  rutin: "Kegiatan rutin",
  nonrutin: "Kegiatan non rutin",
  komandan: "Komandan lantai",
  petugas: "Petugas Kerohanian",
  konsumsi: "Petugas Konsumsi",
};

/** What the Kegiatan asrama screen shows. */
export interface ActivitiesParams {
  view: ActivityView;
  /** The day of Jadwal harian and of Komandan lantai, or a day of the week of Mingguan. */
  day: string;
  /**
   * In Mingguan of another week, the day of Jadwal harian it was opened
   * from, which "Harian" returns to; left out when that is `day`.
   */
  from?: string;
  /** The page of Kegiatan non rutin, or of the files under Kegiatan rutin, from 1. */
  page: number;
  /**
   * The activity "Penghitungan kehadiran" is open on in Jadwal harian, or
   * null for the one it opens on by itself.
   */
  counted: string | null;
  /**
   * The floor staff who may fill any floor fill in "Penghitungan
   * kehadiran", or null before one is picked.
   */
  floor: CommandedFloor | null;
  /** The group of "Petugas Kerohanian"; left out for the first one managed. */
  group?: WorshipGroup | undefined;
}

const PAGE = /^[1-9]\d{0,5}$/;
/** The days Jadwal harian opens: a day far outside them is a typing slip. */
const FIRST_DAY = "2000-01-01";
const LAST_DAY = "2199-12-31";

const FLOOR_PARAM = /^([a-z_]+)-([0-9])$/;

/** The floor an address names as "cipta_bakti-2", or null for none. */
export function floorParam(text: string): CommandedFloor | null {
  const [, dormText = "", floorText = ""] = FLOOR_PARAM.exec(text) ?? [];
  const dorm = commanderDormOf(dormText);
  const floor = COMMANDER_FLOORS.find((each) => String(each) === floorText);
  if (dorm === null || floor === undefined) return null;
  return { dorm, floor };
}

function isOpenable(day: string): boolean {
  return isDay(day) && day >= FIRST_DAY && day <= LAST_DAY;
}

/**
 * What the address asks the screen for. Nothing in an address is trusted:
 * a list that is not understood counts as Jadwal harian, a day as today,
 * and a page as the first one.
 */
export function readActivitiesParams(
  params: SearchParams,
  today: string,
): ActivitiesParams {
  const view = firstParam(params.lihat);
  const day = firstParam(params.tgl);
  const page = firstParam(params.hal);
  const from = firstParam(params.dari);
  const counted = firstParam(params.hitung);
  const floor = floorParam(firstParam(params.lantai));
  const group = WORSHIP_GROUPS.find(
    (known) => known === firstParam(params.kelompok),
  );
  return {
    view: ACTIVITY_VIEWS.find((known) => known === view) ?? "harian",
    day: isOpenable(day) ? day : today,
    ...(view === "mingguan" && isOpenable(from) ? { from } : {}),
    page: PAGE.test(page) ? Number(page) : 1,
    counted: isUuid(counted) ? counted : null,
    floor,
    ...(group === undefined ? {} : { group }),
  };
}

/** The lists an account opens: Komandan lantai only for those who may see it. */
export function viewsFor(
  mayViewCommanders: boolean,
  mayManageOfficers = false,
  mayManageMealOfficers = false,
): ActivityView[] {
  return ACTIVITY_VIEWS.filter((view) => {
    if (view === "komandan") return mayViewCommanders;
    if (view === "petugas") return mayManageOfficers;
    if (view === "konsumsi") return mayManageMealOfficers;
    return true;
  });
}

/** What the screen opens: a list the account may not open is Jadwal harian. */
export function openedParams(
  params: ActivitiesParams,
  views: readonly ActivityView[],
): ActivitiesParams {
  if (views.includes(params.view)) return params;
  return { ...params, view: "harian" };
}

function hasDay(view: ActivityView): boolean {
  if (view === "petugas" || view === "konsumsi") return true;
  return view === "harian" || view === "mingguan" || view === "komandan";
}

/**
 * The address of the screen. Jadwal harian, today and the first page are
 * left out, and so are the day, the page and the counted activity of a
 * list that has none.
 */
export function activitiesAddress(
  { view, day, from, page, counted, floor, group }: ActivitiesParams,
  today: string,
): string {
  const params = new URLSearchParams();
  if (view !== "harian") params.set("lihat", view);
  if (hasDay(view) && day !== today) params.set("tgl", day);
  if (view === "mingguan" && from !== undefined && from !== day) {
    params.set("dari", from);
  }
  if (view === "harian" && counted !== null) params.set("hitung", counted);
  if (view === "harian" && floor !== null) {
    params.set("lantai", `${floor.dorm}-${floor.floor}`);
  }
  if (view === "petugas" && group !== undefined) params.set("kelompok", group);
  const hasPages = view === "nonrutin" || view === "rutin";
  if (hasPages && page > 1) params.set("hal", String(page));
  const text = params.toString();
  return text === "" ? ACTIVITIES_ADDRESS : `${ACTIVITIES_ADDRESS}?${text}`;
}
