import type { PlaceStart } from "./cleaning-place-list";
import {
  type RollingPlan,
  roomsMoved,
  roundFrom,
  roundStart,
} from "./cleaning-rolling";
import type { RoomWithStudents } from "./rooms-with-students";

/** What the order needs to know of a place. */
export interface TurnPlace {
  id: string;
  /** Null for a place without a floor, which takes no part. */
  start: Pick<PlaceStart, "floor" | "firstRoomId" | "startsOn"> | null;
  /** The room it stays in until its start. */
  heldRoomId?: string | null;
}

/** The room each place is in for a round, by the place. */
export type Turns = Map<string, RoomWithStudents>;

/** The rooms places already have this round, by the place. */
export type KeptRooms = ReadonlyMap<string, string>;

/** The round the places are asked for: how they move, and its first day. */
interface Round {
  plan: RollingPlan;
  start: string;
}

/** What may be left out: the usual rolling, and no room held already. */
interface Held {
  plan?: RollingPlan | undefined;
  kept?: KeptRooms | undefined;
}

/** Any day long ago: the rounds of every floor are counted from it. */
const LONG_AGO = "2000-01-03";
const NONE_KEPT: KeptRooms = new Map();

/** The oldest start first, so a place added later gives way. */
function byStart(one: StartedPlace, other: StartedPlace): number {
  const [a, b] = [one, other].map(({ id, start }) => `${start.startsOn} ${id}`);
  return (a ?? "") < (b ?? "") ? -1 : 1;
}

type StartedPlace = TurnPlace & { start: NonNullable<TurnPlace["start"]> };

function hasStarted({ start }: StartedPlace, round: Round): boolean {
  return roundFrom(round.plan, start.startsOn) <= round.start;
}

/**
 * The room a place stays in: the one it had earlier this round, or, while
 * its start is yet to come, the one it was in when it got that start.
 */
function stayingIn(
  place: StartedPlace,
  round: Round,
  kept: KeptRooms,
): string | undefined {
  const held = hasStarted(place, round) ? null : place.heldRoomId;
  return kept.get(place.id) ?? held ?? undefined;
}

/**
 * The places of a floor that take part, in the order they choose: those
 * whose start has come, and those still in a room of it this round, whose
 * new start is yet to come.
 */
function placesInTurn(
  places: readonly TurnPlace[],
  floor: number,
  rooms: readonly RoomWithStudents[],
  round: Round,
  kept: KeptRooms,
): StartedPlace[] {
  return places
    .filter((place): place is StartedPlace => place.start !== null)
    .filter(({ start }) => start.floor === floor)
    .filter(
      (place) =>
        hasStarted(place, round) ||
        rooms.some((room) => room.id === stayingIn(place, round, kept)),
    )
    .sort(byStart);
}

/** The room of the round, counted from the first room. */
function roomInTurn(
  { start }: StartedPlace,
  rooms: RoomWithStudents[],
  { plan, start: day }: Round,
): string | undefined {
  const first = rooms.findIndex((room) => room.id === start.firstRoomId);
  if (first === -1) return undefined;
  const from = roundFrom(plan, start.startsOn);
  const moved = roomsMoved(plan, from, day, rooms.length);
  return rooms[(first + moved) % rooms.length]?.id;
}

function turnsOfFloor(
  places: StartedPlace[],
  rooms: RoomWithStudents[],
  round: Round,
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
  for (const place of places) {
    giveIfFree(place, stayingIn(place, round, kept));
  }
  for (const place of places) {
    giveIfFree(place, roomInTurn(place, rooms, round));
  }

  // The rooms from the one whose round it is on, so also the places left
  // go to another room each round: first to the free rooms, then as a
  // second place of a room.
  const turned = roomsMoved(round.plan, LONG_AGO, round.start, rooms.length);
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
 * The room each place of a dorm is in for the round `day` is in: in its
 * first round its first room, and after each move the room that many
 * further on its floor, by number, going round after the last. `plan` says
 * how the places of the dorm move: every Senin unless staff set it.
 * `rooms` are the rooms with students of the dorm, by floor and number.
 *
 * Every room holds one place while a floor has as many places as rooms.
 * A place whose first room has no students now, or whose room another
 * place has, goes to a room without a place, so no place is left out; only
 * with more places than rooms does a room hold two. A place in `kept`
 * stays in that room while it has students, also when staff gave it a new
 * start that is yet to come.
 */
export function turnsOfRound(
  places: readonly TurnPlace[],
  rooms: readonly RoomWithStudents[],
  day: string,
  { plan = [], kept = NONE_KEPT }: Held = {},
): Turns {
  const round: Round = { plan, start: roundStart(plan, day) };
  const floors = new Set(rooms.map((room) => room.floor));
  const turns: Turns = new Map();
  for (const floor of floors) {
    const roomsHere = rooms.filter((room) => room.floor === floor);
    const onFloor = turnsOfFloor(
      placesInTurn(places, floor, roomsHere, round, kept),
      roomsHere,
      round,
      kept,
    );
    for (const [placeId, room] of onFloor) turns.set(placeId, room);
  }
  return turns;
}
