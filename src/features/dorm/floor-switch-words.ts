import { campusDay } from "@/academic-periods/campus-day";
import { dayWords } from "./activity-words";

/** The newest change of the switch of a floor. */
export interface FloorSwitch {
  dorm: string;
  floor: number;
  /** The first day the floor is open; null once turned off. */
  opensOn: string | null;
  changedBy: string;
  changedAt: Date;
}

/** Whether a floor is open, or set to open: what "Matikan" turns off. */
export function isSwitchedOn(state: FloorSwitch | undefined): boolean {
  return state !== undefined && state.opensOn !== null;
}

function stateWords(opensOn: string | null, today: string): string {
  if (opensOn === null) return "mati";
  if (opensOn > today) return `menyala mulai ${dayWords(opensOn)}`;
  return `menyala sejak ${dayWords(opensOn)}`;
}

/** What "Komandan lantai" says of the switch of a floor on `today`. */
export function floorSwitchWords(
  state: FloorSwitch | undefined,
  today: string,
): string {
  if (state === undefined) return "Presensi di MEDALI: mati";
  const words = `Presensi di MEDALI: ${stateWords(state.opensOn, today)}`;
  const changed = dayWords(campusDay(state.changedAt));
  return `${words}. Diubah ${state.changedBy}, ${changed}.`;
}
