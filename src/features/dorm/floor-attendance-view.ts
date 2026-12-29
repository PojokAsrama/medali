import { DORM_SHORT_NAMES } from "@/dorms/dorms";
import { type CommandedFloor, isOnFloor } from "@/dorms/floor-commanders";
import { shownMoment } from "@/ui/day";
import type { ActivityRow } from "./activity-row";
import type { CountMarks } from "./count-ids";
import type { Participant } from "./count-view";
import {
  choiceOfMark,
  countsAsPresent,
  type FloorChoices,
  type KeptChoices,
  markOfChoice,
} from "./floor-choices";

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
      /** What the count keeps of each resident. */
      choices: FloorChoices;
      /** Whether the account sees and may choose Haid and Mandi wajib here. */
      seesReasons: boolean;
      /** The residents who had Mandi wajib twice this month in other counts. */
      ghuslUsedUp: string[];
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

/** The numbers of a floor: Jumlah, Hadir (Telat too) and Kurang. */
export function floorNumbers(
  residents: Participant[],
  choices: FloorChoices,
): { total: number; present: number; missing: number } {
  const total = residents.length;
  const present = residents.filter(({ id }) => countsAsPresent(choices[id]));
  return { total, present: present.length, missing: total - present.length };
}

/** "(n) dari (m) hadir": how many of the residents count as Hadir. */
export function presentWords(
  residents: Participant[],
  choices: FloorChoices,
): string {
  const present = residents.filter(({ id }) => countsAsPresent(choices[id]));
  return `${present.length} dari ${residents.length} hadir`;
}

function isNoneAbsent(
  residents: Participant[],
  choices: FloorChoices,
): boolean {
  return residents.every(({ id }) => (choices[id] ?? "absent") !== "absent");
}

/**
 * The choices after "Hadir semua" of a room: every resident of the room
 * who is Tidak hadir becomes Hadir, or, when none is, every resident of
 * the room becomes Tidak hadir. Residents of other rooms stay as they are.
 */
export function withRoomTicked(
  choices: FloorChoices,
  residents: Participant[],
): FloorChoices {
  const next = { ...choices };
  const untick = isNoneAbsent(residents, choices);
  for (const { id } of residents) {
    if (untick) next[id] = "absent";
    else if ((next[id] ?? "absent") === "absent") next[id] = "present";
  }
  return next;
}

/** "Hadir semua" while someone in the room is Tidak hadir, then "Kosongkan". */
export function roomButtonWords(
  residents: Participant[],
  choices: FloorChoices,
): string {
  return isNoneAbsent(residents, choices) ? "Kosongkan" : "Hadir semua";
}

/** The mark of each resident by their choice; one without is Tidak hadir. */
export function floorMarks(
  residents: Participant[],
  choices: KeptChoices,
): CountMarks {
  const marks: CountMarks = {};
  for (const { id } of residents) {
    marks[id] = markOfChoice(choices[id] ?? "absent");
  }
  return marks;
}

/** The choice a count keeps of each of the residents it holds. */
export function choicesIn(
  marks: CountMarks,
  residents: Participant[],
): KeptChoices {
  const choices: KeptChoices = {};
  for (const { id } of residents) {
    const mark = marks[id];
    if (mark) choices[id] = choiceOfMark(mark);
  }
  return choices;
}

/** "Presensi lantai (n)", n being the floor. */
export function floorTitle(floor: CommandedFloor): string {
  return `Presensi lantai (${floor.floor})`;
}

/** "Cipta Bakti · Lantai 2", where staff pick among the floors of both dorms. */
export function floorPlaceWords(floor: CommandedFloor): string {
  return `${DORM_SHORT_NAMES[floor.dorm]} · Lantai ${floor.floor}`;
}

/**
 * Whether the count keeps every resident shown. A floor of a worship
 * activity is filled by several, each for its own religions, so a saved
 * floor may still miss some.
 */
export function isWholeFloorKept(
  residents: Participant[],
  kept: FloorChoices,
): boolean {
  return residents.every(({ id }) => kept[id] !== undefined);
}

/**
 * Whether the residents shown are filled yet, and when and by whom the
 * floor was saved last. `choices` is what the count keeps of them.
 */
export function floorStatusWords(
  kept: KeptFloor | null,
  residents: Participant[],
  choices: FloorChoices,
): string {
  const notFilled = "Belum diisi. Pilih kehadiran tiap penghuni, lalu simpan.";
  if (kept === null) return notFilled;
  const saved = `terakhir disimpan ${shownMoment(kept.savedAt)} oleh ${kept.savedBy}`;
  if (isWholeFloorKept(residents, choices)) {
    return `Sudah diisi, ${saved}. Dapat diubah lagi hari ini.`;
  }
  const isNoneKept = residents.every(({ id }) => choices[id] === undefined);
  if (isNoneKept) return notFilled;
  return `Sebagian sudah diisi, ${saved}. Yang belum diisi tersimpan sesuai pilihan di bawah saat Anda menyimpan.`;
}
