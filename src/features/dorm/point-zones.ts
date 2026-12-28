/*
 * The colour zone of a resident's violation points in a semester. Read by
 * the screen parts in the browser, so nothing here may take from the
 * database code.
 */

/** From the fewest points to the most. */
export const POINT_ZONES = [
  "white",
  "green",
  "yellow",
  "orange",
  "purple",
  "red",
  "black",
] as const;

export type PointZone = (typeof POINT_ZONES)[number];

/** The fewest points of each zone, by the BAM handbook of 2026/2027: putih up to 15, hitam from 100. */
export const ZONE_STARTS: Record<PointZone, number> = {
  white: 0,
  green: 16,
  yellow: 31,
  orange: 46,
  purple: 61,
  red: 76,
  black: 100,
};

const ZONE_WORDS: Record<PointZone, string> = {
  white: "Putih",
  green: "Hijau",
  yellow: "Kuning",
  orange: "Oranye",
  purple: "Ungu",
  red: "Merah",
  black: "Hitam",
};

/** What each zone means, by the same handbook. */
const ZONE_MEANINGS: Record<PointZone, string> = {
  white: "Zona aman",
  green: "Teguran BAM",
  yellow: "SP 1",
  orange: "SP 2",
  purple: "SP 3",
  red: "Teguran UPK",
  black: "Teguran Komdis",
};

/** A zone with what it means, such as "Kuning (SP 1)". */
export function zoneWords(zone: PointZone): string {
  return `${ZONE_WORDS[zone]} (${ZONE_MEANINGS[zone]})`;
}

/** The zone of a semester's points. */
export function zoneOf(points: number): PointZone {
  let zone: PointZone = "white";
  for (const each of POINT_ZONES) {
    if (points >= ZONE_STARTS[each]) zone = each;
  }
  return zone;
}
