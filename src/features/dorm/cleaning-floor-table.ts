import {
  nameElsewhere,
  SECTOR_MISSING,
  SECTOR_NAME_TWICE,
} from "./cleaning-messages";
import { sameName } from "./cleaning-paste";
import { parsePlaceName } from "./cleaning-place-input";
import type { ListedPlace } from "./cleaning-place-list";
import {
  type RollingPlan,
  roundFrom,
  roundStart,
  startAtOnce,
} from "./cleaning-rolling";
import { turnsOfRound } from "./cleaning-turns";
import type { RoomWithStudents } from "./rooms-with-students";

/** A row of "Atur sektor": a room with the place it gets. */
export interface FloorRow {
  room: RoomWithStudents;
  /** The place the row came with, which a new name renames; null for none. */
  placeId: string | null;
  name: string;
}

/** A row as it will be saved, or with why it cannot be. */
export interface ReadRow extends FloorRow {
  fault: string | null;
}

export interface FloorReading {
  rows: ReadRow[];
  /** How many rows have a name. */
  filled: number;
  /** The places of the floor no row holds: more places than rooms. */
  left: ListedPlace[];
  maySave: boolean;
}

/** What the table of a floor is made of. */
interface Floor {
  floor: number;
  /** The places of the dorm that are not removed. */
  places: readonly ListedPlace[];
  /** The rooms with students of the dorm. */
  rooms: readonly RoomWithStudents[];
}

function placesOn({ floor, places }: Floor): ListedPlace[] {
  return places.filter((place) => place.start?.floor === floor);
}

/**
 * What a floor looks like to its table: its places with their starts, and
 * its rooms. Another one means the table was made of an older floor, and a
 * name in it could reach the wrong place.
 */
export function floorSeen(on: Floor): string {
  const places = placesOn(on).map(({ id, name, start }) =>
    [id, name, start?.firstRoomId, start?.startsOn].join(" "),
  );
  const rooms = on.rooms
    .filter((room) => room.floor === on.floor)
    .map((room) => room.id);
  return [...places.sort(), ...rooms.sort()].join("\n");
}

/**
 * The places a new name would rename, each with the name it has now: also
 * their duties of today and before show the new one.
 */
export function renamedPlaces(
  rows: readonly FloorRow[],
  places: readonly ListedPlace[],
): { from: string; to: string }[] {
  return rows.flatMap(({ placeId, name }) => {
    const from = places.find((place) => place.id === placeId)?.name;
    const to = name.trim();
    return from === undefined || to === "" || sameName(from, to)
      ? []
      : [{ from, to }];
  });
}

/**
 * The last start set on a floor when that is still to come, or null.
 */
export function startToCome(
  floor: Floor,
  plan: RollingPlan,
  today: string,
): string | null {
  const last = placesOn(floor)
    .map((place) => roundFrom(plan, place.start?.startsOn ?? today))
    .sort()
    .at(-1);
  return last !== undefined && last > roundStart(plan, today) ? last : null;
}

/**
 * The day a new order of a floor starts: the next round while any place of
 * it holds a room this round (`running`), so no room changes place
 * halfway; else the start that was set, or at once.
 */
export function floorStart(
  floor: Floor,
  running: ReadonlySet<string>,
  { plan, today, next }: { plan: RollingPlan; today: string; next: string },
): string {
  if (placesOn(floor).some((place) => running.has(place.id))) return next;
  return startToCome(floor, plan, today) ?? startAtOnce(plan, today);
}

/**
 * The rows of a floor: every room with students, with the place it would
 * get on `startsOn` as things stand. A place without a room that day goes
 * to a room without a place, and a room left over has an empty name.
 */
export function floorRows(
  on: Floor,
  startsOn: string,
  plan: RollingPlan,
): FloorRow[] {
  const here = placesOn(on);
  const rooms = on.rooms.filter((room) => room.floor === on.floor);
  const turns = turnsOfRound(here, rooms, startsOn, { plan });
  const byRoom = new Map<string, ListedPlace>();
  for (const place of here) {
    const room = turns.get(place.id);
    if (room && !byRoom.has(room.id)) byRoom.set(room.id, place);
  }
  const given = new Set([...byRoom.values()].map((place) => place.id));
  const waiting = here.filter((place) => !given.has(place.id));
  return rooms.map((room) => {
    const place = byRoom.get(room.id) ?? waiting.shift();
    return { room, placeId: place?.id ?? null, name: place?.name ?? "" };
  });
}

function faultOf(row: FloorRow, at: number, rows: FloorRow[], on: Floor) {
  if (row.name.trim() === "") return SECTOR_MISSING;
  const name = parsePlaceName(row.name);
  if (!name.ok) return name.error;
  const isTwice = rows.some(
    (other, index) => index !== at && sameName(other.name.trim(), name.value),
  );
  if (isTwice) return SECTOR_NAME_TWICE;
  const kept = on.places.find((place) => sameName(place.name, name.value));
  if (kept?.start && kept.start.floor !== on.floor) {
    return nameElsewhere(kept.start.floor);
  }
  return null;
}

/**
 * Which place each row is. A name the floor has already is that place,
 * wherever it was typed; any other name renames the place the row came
 * with, or one no row holds, and is a new place once there is none.
 */
function withPlaces(rows: FloorRow[], on: Floor): FloorRow[] {
  const free = new Map(placesOn(on).map((place) => [place.id, place]));
  const named = rows.map((row) => {
    const place = on.places.find((each) =>
      sameName(each.name, row.name.trim()),
    );
    if (place) free.delete(place.id);
    return place?.id ?? null;
  });
  const own = rows.map((row, at) => {
    const id = named[at] ?? row.placeId;
    if (named[at] || (id !== null && free.delete(id))) return id;
    return null;
  });
  return rows.map((row, at) => {
    const [spare] = free.keys();
    const id = own[at] ?? spare ?? null;
    if (id !== null) free.delete(id);
    return { ...row, placeId: id };
  });
}

/**
 * Reads the rows of a floor as sent: what each will be, what is wrong with
 * it, and the places left without a room. Used by the table to show it and
 * by the server to save it.
 */
export function readFloorRows(rows: FloorRow[], on: Floor): FloorReading {
  const read = withPlaces(rows, on).map((row, at) => ({
    ...row,
    fault: faultOf(row, at, rows, on),
  }));
  const held = new Set(read.map((row) => row.placeId));
  const left = placesOn(on).filter((place) => !held.has(place.id));
  return {
    rows: read,
    filled: rows.filter((row) => row.name.trim() !== "").length,
    left,
    maySave:
      rows.length > 0 &&
      left.length === 0 &&
      read.every((row) => row.fault === null),
  };
}

/** How often names are drawn again so no room keeps its place. */
const DRAWS_MAX = 200;

function drawn<Item>(items: readonly Item[], random: () => number): Item[] {
  const left = [...items];
  const order: Item[] = [];
  while (left.length > 0) {
    order.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return order;
}

/**
 * "Acak": the places of a floor given to its rooms anew by chance, none to
 * a room that holds it now, by `now`, the names each room holds by its
 * number. Where that cannot be, as on a floor with one room, as few rooms
 * as possible keep theirs.
 */
export function shuffledRows(
  rows: readonly FloorRow[],
  now: ReadonlyMap<string, readonly string[]>,
  random: () => number = Math.random,
): FloorRow[] {
  let best: FloorRow[] = [...rows];
  let fewest = Number.POSITIVE_INFINITY;
  for (let draw = 0; draw < DRAWS_MAX && fewest > 0; draw++) {
    const order = drawn(rows, random);
    const given = rows.map(({ room }, at) => {
      const { placeId = null, name = "" } = order[at] ?? {};
      return { room, placeId, name };
    });
    const kept = given.filter(({ room, name }) =>
      now.get(room.number)?.some((held) => sameName(held, name.trim())),
    ).length;
    if (kept < fewest) [best, fewest] = [given, kept];
  }
  return best;
}
