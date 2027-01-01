import shared from "@/ui/data-screen.module.css";
import { PLACE_NAME_MAX_LENGTH } from "./cleaning-ids";
import type { PlaceStart } from "./cleaning-place-list";
import { roomWords } from "./cleaning-rows";
import type { RoomWithStudents } from "./rooms-with-students";

interface RoomOption {
  id: string;
  words: string;
}

interface FloorOptions {
  floor: number;
  rooms: RoomOption[];
}

/**
 * The rooms offered as the first room, by floor: those with students, and
 * the one the place starts at already, also once nobody lives there.
 */
export function firstRoomOptions(
  rooms: readonly RoomWithStudents[],
  start: PlaceStart | null,
): FloorOptions[] {
  const byFloor = new Map<number, RoomOption[]>();
  const add = (floor: number, option: RoomOption) => {
    byFloor.set(floor, [...(byFloor.get(floor) ?? []), option]);
  };
  for (const { floor, id, number } of rooms) {
    add(floor, { id, words: roomWords(number) });
  }
  const isOffered = rooms.some((room) => room.id === start?.firstRoomId);
  if (start?.firstRoomId && !isOffered) {
    const words = `${roomWords(start.firstRoomNumber ?? "")} (tanpa penghuni)`;
    add(start.floor, { id: start.firstRoomId, words });
  }
  return [...byFloor]
    .sort(([one], [other]) => one - other)
    .map(([floor, options]) => ({ floor, rooms: options }));
}

/** The name of a place. */
export function PlaceNameField({
  label,
  name,
}: {
  label: string;
  name: string;
}) {
  return (
    <label className={shared.field}>
      {label}
      <input
        name="name"
        className={shared.input}
        defaultValue={name}
        placeholder="Misalnya Musala atau Koridor lantai 2"
        maxLength={PLACE_NAME_MAX_LENGTH}
      />
    </label>
  );
}

/**
 * Where a place starts: its floor with the room that holds it first,
 * picked as one, and the day it starts, `startsOn` unless it has one.
 */
export function PlaceStartFields({
  rooms,
  start,
  startsOn,
}: {
  rooms: readonly RoomWithStudents[];
  start: PlaceStart | null;
  startsOn: string;
}) {
  return (
    <>
      <label className={shared.field}>
        Lantai dan kamar awal
        <select
          name="roomId"
          className={shared.input}
          defaultValue={start?.firstRoomId ?? ""}
        >
          <option value="">Pilih lantai dan kamar…</option>
          {firstRoomOptions(rooms, start).map((floor) => (
            <optgroup key={floor.floor} label={`Lantai ${floor.floor}`}>
              {floor.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.words}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label className={shared.field}>
        Mulai giliran
        <input
          name="startsOn"
          type="date"
          className={shared.input}
          defaultValue={start?.startsOn ?? startsOn}
        />
      </label>
    </>
  );
}
