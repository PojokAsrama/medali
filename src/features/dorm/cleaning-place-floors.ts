import type { ListedPlace } from "./cleaning-place-list";
import type { RoomWithStudents } from "./rooms-with-students";

/** One floor of a dorm with its places. */
export interface PlaceFloor {
  floor: number;
  places: ListedPlace[];
  /** How many rooms with students it has. */
  rooms: number;
}

/**
 * The floors of a dorm that have a place or a room with students, the
 * lowest first. A place without a floor is on none of them.
 */
export function placeFloors(
  places: readonly ListedPlace[],
  rooms: readonly RoomWithStudents[],
): PlaceFloor[] {
  const floors = new Set<number>();
  for (const room of rooms) floors.add(room.floor);
  for (const place of places) if (place.start) floors.add(place.start.floor);
  return [...floors]
    .sort((one, other) => one - other)
    .map((floor) => ({
      floor,
      places: places.filter((place) => place.start?.floor === floor),
      rooms: rooms.filter((room) => room.floor === floor).length,
    }));
}

/** The places staff have yet to give a floor and a week-1 room. */
export function placesToSet(places: readonly ListedPlace[]): ListedPlace[] {
  return places.filter((place) => place.start === null);
}
