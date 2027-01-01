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

/**
 * What staff are told of a floor whose places and rooms with students are
 * not as many, such as "Lantai 8: 16 tempat untuk 15 kamar". Null when
 * every room holds exactly one place.
 */
export function mismatchWords({
  floor,
  places,
  rooms,
}: PlaceFloor): string | null {
  if (places.length === rooms) return null;
  const counted = places.length.toLocaleString("id-ID");
  return `Lantai ${floor}: ${counted} tempat untuk ${rooms.toLocaleString("id-ID")} kamar`;
}

/** What is to be done about such a floor. */
export function mismatchHelp({ places, rooms }: PlaceFloor): string {
  return places.length > rooms
    ? "Gabungkan dua tempat menjadi satu sampai jumlahnya sama."
    : "Isi kamar yang masih kosong lewat Atur sektor. Kamar tanpa tempat membersihkan kamarnya sendiri.";
}

/** The places staff have yet to give a floor and a first room. */
export function placesToSet(places: readonly ListedPlace[]): ListedPlace[] {
  return places.filter((place) => place.start === null);
}
