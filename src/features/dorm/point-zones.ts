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
  "brown",
  "red",
  "black",
] as const;

export type PointZone = (typeof POINT_ZONES)[number];

/** The fewest points of each zone: putih up to 29, hitam from 100. */
export const ZONE_STARTS: Record<PointZone, number> = {
  white: 0,
  green: 30,
  yellow: 40,
  orange: 50,
  brown: 70,
  red: 90,
  black: 100,
};

export const ZONE_WORDS: Record<PointZone, string> = {
  white: "Putih",
  green: "Hijau",
  yellow: "Kuning",
  orange: "Oranye",
  brown: "Coklat",
  red: "Merah",
  black: "Hitam",
};

/** The zone of a semester's points. */
export function zoneOf(points: number): PointZone {
  let zone: PointZone = "white";
  for (const each of POINT_ZONES) {
    if (points >= ZONE_STARTS[each]) zone = each;
  }
  return zone;
}
