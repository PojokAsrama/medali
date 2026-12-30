import { daysAfter } from "@/academic-periods/days-after";
import {
  PASTE_EMPTY,
  PASTE_LINE_UNREAD,
  PASTE_NAME_TWICE,
  PASTE_ROOM_TWICE,
  pastedNameElsewhere,
  pastedRoomUnknown,
} from "./cleaning-messages";
import { parsePlaceName } from "./cleaning-place-input";
import type { ListedPlace } from "./cleaning-place-list";
import type { RoomWithStudents } from "./rooms-with-students";

/** A line of the list that gives a place of the floor its week-1 room. */
export interface PastedPlace {
  name: string;
  room: RoomWithStudents;
  /** The place of the dorm with this name, or null for a new one. */
  placeId: string | null;
}

/** A line that cannot be saved, with why. */
export interface PasteFault {
  line: number;
  text: string;
  reason: string;
}

export interface PastePlan {
  places: PastedPlace[];
  faults: PasteFault[];
  /** The places of the floor the list does not name, which stay. */
  unnamed: ListedPlace[];
  /** The rooms of the floor no line starts at. */
  roomsLeft: RoomWithStudents[];
}

/** What the lines are checked against. */
interface PasteFloor {
  floor: number;
  /** The places of the dorm that are not removed. */
  places: readonly ListedPlace[];
  /** The rooms with students of the dorm. */
  rooms: readonly RoomWithStudents[];
}

const DAYS_IN_WEEK = 7;

/**
 * The Senin week 1 of a pasted list starts unless staff pick another:
 * `monday`, this week's, on a floor without places. The places of a floor
 * already running stay in their rooms until Minggu, so there it is next
 * week's, or the last start set when that is still to come.
 */
export function firstMonday(
  places: readonly ListedPlace[],
  floor: number | undefined,
  monday: string,
): string {
  const starts = places
    .flatMap(({ start }) =>
      start && start.floor === floor ? [start.startsOn] : [],
    )
    .sort();
  const last = starts.at(-1);
  if (last === undefined) return monday;
  return last > monday ? last : daysAfter(monday, DAYS_IN_WEEK);
}

/** Longer than any name with its room: such a line is not read. */
const LINE_MAX_LENGTH = 300;

/**
 * A name, a sign between, and the room number at the end, such as
 * "Musala - 201", "Musala: Kamar 201" or two cells of a sheet. The web of
 * BAM writes a room as CB-201 or DR-201, which needs no sign before it.
 */
const PLACE_LINE =
  /^(.+?)\s*(?:[-–—:;|,=\t]\s*(?:kamar\s+)?(?:(?:cb|dr)-)?|\s(?:cb|dr)-)([a-z0-9]+)$/i;

function sameName(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase();
}

/** Reads one line, or gives why it cannot be saved. */
function readLine(
  text: string,
  { floor, places, rooms }: PasteFloor,
  before: readonly PastedPlace[],
): PastedPlace | string {
  const read = text.length > LINE_MAX_LENGTH ? null : PLACE_LINE.exec(text);
  if (!read) return PASTE_LINE_UNREAD;
  const [, sentName = "", sentNumber = ""] = read;
  const name = parsePlaceName(sentName);
  if (!name.ok) return name.error;
  const number = sentNumber.toUpperCase();
  const room = rooms.find(
    (each) => each.floor === floor && each.number === number,
  );
  if (!room) return pastedRoomUnknown(number, floor);
  if (before.some((each) => each.room.id === room.id)) return PASTE_ROOM_TWICE;
  if (before.some((each) => sameName(each.name, name.value))) {
    return PASTE_NAME_TWICE;
  }
  const kept = places.find((place) => sameName(place.name, name.value));
  if (kept?.start && kept.start.floor !== floor) {
    return pastedNameElsewhere(kept.start.floor);
  }
  return { name: name.value, room, placeId: kept?.id ?? null };
}

/**
 * What a pasted list changes on one floor: each line is a place with the
 * room it starts at. A name the dorm has already gives that place its new
 * start, any other name is a new place, and nothing is removed. Used by
 * the box to show what will happen and by the server to do it.
 */
export function planPastedPlaces(sent: string, on: PasteFloor): PastePlan {
  const places: PastedPlace[] = [];
  const faults: PasteFault[] = [];
  sent.split("\n").forEach((raw, at) => {
    const text = raw.trim();
    if (text === "") return;
    const read = readLine(text, on, places);
    if (typeof read === "string") {
      faults.push({ line: at + 1, text, reason: read });
    } else {
      places.push(read);
    }
  });
  if (places.length === 0 && faults.length === 0) {
    faults.push({ line: 0, text: "", reason: PASTE_EMPTY });
  }
  const named = new Set(places.map((place) => place.placeId));
  const used = new Set(places.map((place) => place.room.id));
  return {
    places,
    faults,
    unnamed: on.places.filter(
      (place) => place.start?.floor === on.floor && !named.has(place.id),
    ),
    roomsLeft: on.rooms.filter(
      (room) => room.floor === on.floor && !used.has(room.id),
    ),
  };
}
