import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import type { CommanderDorm, FloorCommander } from "@/dorms/floor-commanders";

/*
 * How "Komandan lantai" names the commander rooms. Read by the screen
 * parts in the browser, so nothing here may take from the database code.
 */

/** "Lantai 2 · Kamar 213", or a dash for a floor with no room with residents. */
export function commanderWords({ floor, room }: FloorCommander): string {
  const where = room === null ? "–" : `Kamar ${room}`;
  return `Lantai ${floor.floor} · ${where}`;
}

/** The dorms in the order "Komandan lantai" shows them. */
export const SHOWN_DORMS: readonly CommanderDorm[] = [
  "cipta_bakti",
  "dana_rakca",
];

/** The floors of each dorm, Cipta Bakti first, in the order given. */
export function dormsOfCommanders(
  floors: readonly FloorCommander[],
): { dorm: CommanderDorm; name: string; floors: FloorCommander[] }[] {
  return SHOWN_DORMS.map((dorm) => ({
    dorm,
    name: DORM_SHORT_NAMES[dorm],
    floors: floors.filter(({ floor }) => floor.dorm === dorm),
  }));
}
