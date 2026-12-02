import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import { type CommandedFloor, isOnFloor } from "@/dorms/floor-commanders";
import { shownMoment } from "@/ui/day";
import type { ActivityRow } from "./activity-row";
import type { CountMarks } from "./count-ids";
import type { Participant } from "./count-view";

/*
 * What "Presensi lantai" shows, and the rules it saves by. Read by the
 * screen parts in the browser, so nothing here may take from the database
 * code.
 */

/** A floor as it is kept in a count: which save it is, by whom and when. */
export interface KeptFloor {
  version: number;
  savedAt: Date;
  savedBy: string;
}

/**
 * "Presensi lantai" of one activity, for its floor commander, or for
 * staff who may fill any floor: closed on any day but the activity's.
 */
export type FloorPanelView =
  | { kind: "not_started"; activity: ActivityRow; floor: CommandedFloor }
  | { kind: "not_its_day"; activity: ActivityRow; floor: CommandedFloor }
  | {
      kind: "open";
      activity: ActivityRow;
      floor: CommandedFloor;
      /** The day the activity is held, which Simpan sends. */
      day: string;
      residents: Participant[];
      /** Those the count keeps as Hadir. */
      presentIds: string[];
      kept: KeptFloor | null;
    };

/** The participants who live on the floor, in the order given. */
export function floorResidents(
  participants: Participant[],
  floor: CommandedFloor,
): Participant[] {
  return participants.filter((participant) => isOnFloor(participant, floor));
}

/** One room of a floor with its residents, in the order given. */
export interface FloorRoom {
  room: string;
  residents: Participant[];
}

/** The residents of a floor, one group per room, in room-number order. */
export function floorRooms(residents: Participant[]): FloorRoom[] {
  const byRoom = new Map<string, Participant[]>();
  for (const resident of residents) {
    const room = resident.room ?? "-";
    const inRoom = byRoom.get(room) ?? [];
    inRoom.push(resident);
    byRoom.set(room, inRoom);
  }
  const rooms = [...byRoom].map(([room, inRoom]) => ({
    room,
    residents: inRoom,
  }));
  return rooms.sort((a, b) =>
    a.room.localeCompare(b.room, undefined, { numeric: true }),
  );
}

/** "(n) dari (m) hadir": how many of the residents are ticked Hadir. */
export function presentWords(
  residents: Participant[],
  present: ReadonlySet<string>,
): string {
  const ticked = residents.filter(({ id }) => present.has(id));
  return `${ticked.length} dari ${residents.length} hadir`;
}

function isAllPresent(
  residents: Participant[],
  present: ReadonlySet<string>,
): boolean {
  return residents.every(({ id }) => present.has(id));
}

/**
 * Those ticked after "Hadir semua" of a room: every resident of the room
 * ticked, or, when all of them already are, none of them. Residents of
 * other rooms stay as they are.
 */
export function withRoomTicked(
  present: ReadonlySet<string>,
  residents: Participant[],
): Set<string> {
  const next = new Set(present);
  const untick = isAllPresent(residents, present);
  for (const { id } of residents) {
    if (untick) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** "Hadir semua" until the whole room is ticked, then "Kosongkan". */
export function roomButtonWords(
  residents: Participant[],
  present: ReadonlySet<string>,
): string {
  return isAllPresent(residents, present) ? "Kosongkan" : "Hadir semua";
}

/** Those ticked Hadir as Hadir, every other resident Tidak hadir. */
export function floorMarks(
  residents: Participant[],
  presentIds: readonly string[],
): CountMarks {
  const present = new Set(presentIds);
  const marks: CountMarks = {};
  for (const { id } of residents) {
    marks[id] = { isAbsent: !present.has(id), note: "" };
  }
  return marks;
}

/** The residents a count keeps as Hadir. */
export function presentIn(
  marks: CountMarks,
  residents: Participant[],
): string[] {
  const present = residents.filter(({ id }) => marks[id]?.isAbsent === false);
  return present.map(({ id }) => id);
}

/** "Presensi lantai (n)", n being the floor. */
export function floorTitle(floor: CommandedFloor): string {
  return `Presensi lantai (${floor.floor})`;
}

/** "Cipta Bakti · Lantai 2", where staff pick among the floors of both dorms. */
export function floorPlaceWords(floor: CommandedFloor): string {
  return `${DORM_SHORT_NAMES[floor.dorm]} · Lantai ${floor.floor}`;
}

/** Whether the floor is filled yet, and when and by whom it was saved last. */
export function floorStatusWords(kept: KeptFloor | null): string {
  if (kept === null) {
    return "Belum diisi. Centang yang hadir, lalu simpan.";
  }
  return `Sudah diisi, terakhir disimpan ${shownMoment(kept.savedAt)} oleh ${kept.savedBy}. Dapat diubah lagi hari ini.`;
}
