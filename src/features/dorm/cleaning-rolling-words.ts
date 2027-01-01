import {
  jumpOn,
  nextRound,
  type Rolling,
  type RollingPlan,
  roundStart,
} from "./cleaning-rolling";
import { type TurnPlace, turnsOfRound } from "./cleaning-turns";
import type { RoomWithStudents } from "./rooms-with-students";

/** The days of the week by their number, from Minggu. */
export const WEEKDAYS = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

/** How the places move, such as "Pindah setiap Senin, maju 7 kamar". */
export function rollingWords({ weekday, backward, jump }: Rolling): string {
  const when = weekday === null ? "hari" : (WEEKDAYS[weekday] ?? "");
  const way = backward ? "mundur" : "maju";
  const rooms =
    jump === null
      ? "7 kamar, atau 5 kalau jumlah kamarnya kelipatan 7"
      : `${jump} kamar`;
  return `Pindah setiap ${when}, ${way} ${rooms}`;
}

/**
 * The floors on which a jump staff pick is not used as it is, since some
 * rooms would never get some places, with the jump used there.
 */
export function unfairFloors(
  jump: number | null,
  rooms: readonly RoomWithStudents[],
): string[] {
  if (jump === null) return [];
  const counts = new Map<number, number>();
  for (const { floor } of rooms)
    counts.set(floor, (counts.get(floor) ?? 0) + 1);
  return [...counts]
    .sort(([one], [other]) => one - other)
    .filter(([, count]) => jumpOn(jump, count) !== jump)
    .map(
      ([floor, count]) =>
        `lantai ${floor} (${count} kamar) memakai ${jumpOn(jump, count)}`,
    );
}

/** What a room cleans in some rounds, one after the other. */
export interface RoomExample {
  room: RoomWithStudents;
  /** The first day of each round with the names of its places. */
  rounds: { startsOn: string; places: string[] }[];
}

const ROUNDS_SHOWN = 4;

/**
 * What the first room of a floor cleans in four rounds from `day` on: of
 * the floors with places the one with the most rooms, where the way they
 * move shows best. Null in a dorm where no floor has a place.
 */
export function exampleOf(
  places: readonly (TurnPlace & { name: string })[],
  rooms: readonly RoomWithStudents[],
  plan: RollingPlan,
  day: string,
): RoomExample | null {
  const floors = new Set(places.map((place) => place.start?.floor));
  const roomsOn = (floor: number) =>
    rooms.filter((each) => each.floor === floor).length;
  const [room] = rooms
    .filter((each) => floors.has(each.floor))
    .sort((one, other) => roomsOn(other.floor) - roomsOn(one.floor));
  if (!room) return null;
  const rounds: RoomExample["rounds"] = [];
  let startsOn = roundStart(plan, day);
  while (rounds.length < ROUNDS_SHOWN) {
    const turns = turnsOfRound(places, rooms, startsOn, { plan });
    const held = places.filter((place) => turns.get(place.id)?.id === room.id);
    rounds.push({ startsOn, places: held.map((place) => place.name) });
    startsOn = nextRound(plan, startsOn);
  }
  return { room, rounds };
}
