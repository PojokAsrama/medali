import { campusDay } from "@/academic-periods/campus-day";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { COMMANDER_FLOORS } from "@/dorms/floor-commanders";
import { isFilledByKonsumsi } from "./activity-row";
import { readParticipants } from "./count-participants";
import { NOT_COUNTED_YET } from "./count-view";
import { readActivityOn } from "./daily-activities";
import type { FloorAttendanceInput } from "./floor-attendance-input";
import { FLOOR_CHANGED } from "./floor-attendance-messages";
import { floorResidents } from "./floor-attendance-view";
import { saveFloorAttendance } from "./save-floor-attendance";

type Officer = Pick<Account, "id" | "roles" | "studentId">;

export interface SavedFloors {
  saved: number[];
  /** The floors refused, each with why. */
  refused: { floor: number; error: string }[];
  /** The version of the open floor, when it was saved. */
  version: number | null;
}

/**
 * "Simpan semua lantai" of a meal: the open floor as the form holds it, and
 * every floor of `others`, not saved yet when the screen was opened, with
 * everybody Hadir. Each floor is saved by the rules of a single save, so
 * one saved by someone else in between is refused, not written over.
 */
export async function saveAllMealFloors(
  db: Database,
  actor: Officer,
  open: FloorAttendanceInput,
  others: readonly number[],
  moment: Date = new Date(),
): Promise<SavedFloors> {
  const done: SavedFloors = { saved: [], refused: [], version: null };
  async function save(input: FloorAttendanceInput) {
    const answer = await saveFloorAttendance(db, actor, input, moment);
    const { floor } = input.floor;
    if (answer.ok) done.saved.push(floor);
    else done.refused.push({ floor, error: answer.error });
    return answer;
  }

  const first = await save(open);
  if (first.ok) done.version = first.value;
  // Another day is refused by the save, so nothing is read for it.
  const day = campusDay(moment);
  if (open.day !== day) return done;
  const activity = await readActivityOn(db, open.activityId, day);
  if (activity === null || !isFilledByKonsumsi(activity)) return done;
  const participants = await readParticipants(db, activity, day);
  for (const number of COMMANDER_FLOORS) {
    if (number === open.floor.floor || !others.includes(number)) continue;
    const floor = { dorm: open.floor.dorm, floor: number };
    const residents = floorResidents(participants, floor);
    if (residents.length === 0) continue;
    await save({
      activityId: open.activityId,
      day,
      floor,
      version: NOT_COUNTED_YET,
      presentIds: residents.map((resident) => resident.id),
      lateIds: [],
      menstruationIds: [],
      ghuslIds: [],
      excusedIds: [],
    });
  }
  return done;
}

/** What the officer is told: the floors saved, and those that were not. */
export function savedFloorsWords({ saved, refused }: SavedFloors): {
  done: string | null;
  error: string | null;
} {
  const listed = [...saved].sort((a, b) => a - b).join(", ");
  const done = saved.length === 0 ? null : `Tersimpan: lantai ${listed}.`;
  if (refused.length === 0) return { done, error: null };
  const why = refused.map(({ floor, error }) => {
    const said =
      error === FLOOR_CHANGED.error ? "sudah disimpan orang lain" : error;
    return `lantai ${floor} (${said.replace(/\.$/, "")})`;
  });
  const error = `Tidak tersimpan: ${why.join("; ")}.`;
  return { done: null, error: done === null ? error : `${done} ${error}` };
}
