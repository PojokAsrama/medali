import { daysBetween } from "@/academic-periods/days-between";
import type { PlaceStart } from "./cleaning-place-list";
import type { RoomWithStudents } from "./rooms-with-students";

/** What the weekly order needs to know of a place. */
export interface TurnPlace {
  id: string;
  /** Null for a place without a floor, which takes no part. */
  start: Pick<PlaceStart, "floor" | "firstRoomId" | "startsOn"> | null;
}

/** The room each place is in for a week, by the place. */
export type Turns = Map<string, RoomWithStudents>;

/** The rooms places already have this week, by the place. */
export type KeptRooms = ReadonlyMap<string, string>;

const DAYS_IN_WEEK = 7;
/** How many rooms a place moves on every Senin: the first that fits. */
const ROOMS_A_WEEK = [7, 5, 3];
/** Any Senin: the weeks of every floor are counted from it. */
const FIRST_MONDAY = "2000-01-03";
const NONE_KEPT: KeptRooms = new Map();

function weeksBetween(from: string, to: string): number {
  return Math.floor(daysBetween(from, to) / DAYS_IN_WEEK);
}

/**
 * How many rooms on a place moves every Senin on a floor with this many
 * rooms: 7, so a room does not get the bathrooms next to each other week
 * after week, as BAM does. A step that divides the number of rooms would
 * leave some rooms out for good, so then it is 5, and 3 when both do.
 */
export function roomsAWeek(rooms: number): number {
  return ROOMS_A_WEEK.find((step) => rooms % step !== 0) ?? 1;
}

/** The oldest start first, so a place added later gives way. */
function byStart(one: StartedPlace, other: StartedPlace): number {
  const [a, b] = [one, other].map(({ id, start }) => `${start.startsOn} ${id}`);
  return (a ?? "") < (b ?? "") ? -1 : 1;
}

type StartedPlace = TurnPlace & { start: NonNullable<TurnPlace["start"]> };

/**
 * The places of a floor that take part, in the order they choose: those
 * whose week 1 has come, and those still in a room of it this week, whose
 * new start is yet to come.
 */
function placesInTurn(
  places: readonly TurnPlace[],
  floor: number,
  rooms: readonly RoomWithStudents[],
  monday: string,
  kept: KeptRooms,
): StartedPlace[] {
  return places
    .filter((place): place is StartedPlace => place.start !== null)
    .filter(({ start }) => start.floor === floor)
    .filter(
      ({ id, start }) =>
        start.startsOn <= monday ||
        rooms.some((room) => room.id === kept.get(id)),
    )
    .sort(byStart);
}

/** The room of the week, counted from the week-1 room. */
function roomInTurn(
  { start }: StartedPlace,
  rooms: RoomWithStudents[],
  monday: string,
): string | undefined {
  const first = rooms.findIndex((room) => room.id === start.firstRoomId);
  if (first === -1) return undefined;
  const weeks = weeksBetween(start.startsOn, monday);
  const moved = weeks * roomsAWeek(rooms.length);
  return rooms[(first + moved) % rooms.length]?.id;
}

function turnsOfFloor(
  places: StartedPlace[],
  rooms: RoomWithStudents[],
  monday: string,
  kept: KeptRooms,
): Turns {
  const turns: Turns = new Map();
  const free = new Map(rooms.map((room) => [room.id, room]));
  const giveIfFree = (place: StartedPlace, roomId: string | undefined) => {
    const room = free.get(roomId ?? "");
    if (turns.has(place.id) || !room) return;
    turns.set(place.id, room);
    free.delete(room.id);
  };
  for (const place of places) giveIfFree(place, kept.get(place.id));
  for (const place of places) {
    giveIfFree(place, roomInTurn(place, rooms, monday));
  }

  // The rooms from the one whose week it is on, so also the places left
  // go to another room each week: first to the free rooms, then as a
  // second place of a room.
  const moved = weeksBetween(FIRST_MONDAY, monday) * roomsAWeek(rooms.length);
  const turned = moved % rooms.length;
  const inOrder = [...rooms.slice(turned), ...rooms.slice(0, turned)];
  const unused = inOrder.filter((room) => free.has(room.id));
  const left = places.filter((place) => !turns.has(place.id));
  left.forEach((place, at) => {
    const room = unused[at] ?? inOrder[(at - unused.length) % inOrder.length];
    if (room) turns.set(place.id, room);
  });
  return turns;
}

/**
 * The room each place of a dorm is in for the week from `monday`: in week
 * 1 its first room, and every Senin after it the room `roomsAWeek` further
 * on its floor, by number, going round after the last. `rooms` are the
 * rooms with students of the dorm, by floor and number.
 *
 * Every room holds one place while a floor has as many places as rooms.
 * A place whose first room has no students now, or whose room another
 * place has, goes to a room without a place, so no place is left out; only
 * with more places than rooms does a room hold two. A place in `kept`
 * stays in that room while it has students, also when staff gave it a new
 * start that is yet to come.
 */
export function turnsOfWeek(
  places: readonly TurnPlace[],
  rooms: readonly RoomWithStudents[],
  monday: string,
  kept: KeptRooms = NONE_KEPT,
): Turns {
  const floors = new Set(rooms.map((room) => room.floor));
  const turns: Turns = new Map();
  for (const floor of floors) {
    const roomsHere = rooms.filter((room) => room.floor === floor);
    const onFloor = turnsOfFloor(
      placesInTurn(places, floor, roomsHere, monday, kept),
      roomsHere,
      monday,
      kept,
    );
    for (const [placeId, room] of onFloor) turns.set(placeId, room);
  }
  return turns;
}
