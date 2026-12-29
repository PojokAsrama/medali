import type { DormId } from "@/dorms/dorms";
import {
  COMMANDER_DORMS,
  type CommandedFloor,
  type CommanderDorm,
  isOnFloor,
} from "@/dorms/floor-commanders";
import type { CountMark, MarkReason } from "./count-ids";

/*
 * What a floor commander chooses for each resident in "Presensi lantai".
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

/** A choice as a count keeps it. */
export type KeptChoice = "present" | "absent" | MarkReason;

/**
 * A choice as the form holds it: "excused" is a kept Haid or Mandi wajib
 * shown as Izin to an account that may not see which, and kept as it is.
 */
export type FloorChoice = KeptChoice | "excused";

/** The choice of each resident, by student; one left out is Tidak hadir. */
export type FloorChoices = Record<string, FloorChoice>;

/** The kept choice of each resident, by student. */
export type KeptChoices = Record<string, KeptChoice>;

export const FLOOR_CHOICE_WORDS: Record<FloorChoice, string> = {
  present: "Hadir",
  late: "Telat",
  absent: "Tidak hadir",
  menstruation: "Haid",
  ghusl: "Mandi wajib",
  excused: "Izin",
};

/** Haid and Mandi wajib, which count as Izin: neither Hadir nor Tidak hadir. */
export const EXCUSED_REASONS = ["menstruation", "ghusl"] as const;

/** At most this many Mandi wajib per resident in a calendar month. */
export const GHUSL_MONTHLY_LIMIT = 2;

/** Whether a reason or a choice counts as Izin. */
export function isExcused(reason: FloorChoice | undefined): boolean {
  if (reason === "excused") return true;
  return EXCUSED_REASONS.some((excused) => excused === reason);
}

/** Haid is for the residents of Cipta Bakti, putri. */
const MENSTRUATION_DORM: DormId = "cipta_bakti";

/** Mandi wajib is for the residents of Dana Rakca, putra. */
const GHUSL_DORM: DormId = "dana_rakca";

/**
 * Whether those filled are of no Muslim, as for the other groups of
 * Kerohanian: they choose Haid for their residents, never Mandi wajib.
 */
export function fillsHaidOnly(
  religions: "every_religion" | readonly string[],
): boolean {
  if (religions === "every_religion") return false;
  return religions.length > 0 && !religions.includes("islam");
}

/** What an activity allows beyond Hadir, Telat and Tidak hadir. */
export interface AllowedReasons {
  allowsMenstruation: boolean;
  allowsGhusl: boolean;
}

/**
 * The choices a resident of `dorm` has at an activity: Hadir, Telat and
 * Tidak hadir, then Haid on an activity with "Boleh Haid" for Cipta
 * Bakti, and Mandi wajib on one with "Boleh Mandi wajib" for Dana Rakca
 * while `ghuslLeft` says the month's limit is not used up.
 */
export function choicesFor(
  dorm: DormId | null,
  activity: AllowedReasons,
  ghuslLeft: boolean,
): FloorChoice[] {
  const choices: FloorChoice[] = ["present", "late", "absent"];
  if (activity.allowsMenstruation && dorm === MENSTRUATION_DORM) {
    choices.push("menstruation");
  }
  if (activity.allowsGhusl && dorm === GHUSL_DORM && ghuslLeft) {
    choices.push("ghusl");
  }
  return choices;
}

/** Whether a choice counts as Hadir: Hadir itself, or Telat. */
export function countsAsPresent(choice: FloorChoice | undefined): boolean {
  return choice === "present" || choice === "late";
}

/** What a count keeps for a choice. */
export function markOfChoice(choice: KeptChoice): CountMark {
  if (choice === "present") return { isAbsent: false, note: "" };
  if (choice === "absent") return { isAbsent: true, note: "" };
  return { isAbsent: false, note: "", reason: choice };
}

/** The choice a kept mark stands for. */
export function choiceOfMark(mark: CountMark): KeptChoice {
  if (mark.reason !== undefined) return mark.reason;
  return mark.isAbsent ? "absent" : "present";
}

/**
 * Where an account sees Haid and Mandi wajib as they are on a day: the
 * floors of these dorms, and the one floor it commands.
 */
export interface ReasonSight {
  dorms: readonly CommanderDorm[];
  floor: CommandedFloor | null;
}

/** An account that sees Haid and Mandi wajib nowhere. */
export const NO_SIGHT: ReasonSight = { dorms: [], floor: null };

/** Whether the sight takes in every floor of both dorms. */
export function seesEverywhere(sight: ReasonSight): boolean {
  return COMMANDER_DORMS.every((dorm) => sight.dorms.includes(dorm));
}

/** Whether the sight takes in a resident of this dorm and room. */
export function seesReasonAt(
  sight: ReasonSight,
  place: { dorm: DormId; room: string | null },
): boolean {
  if (sight.dorms.some((dorm) => dorm === place.dorm)) return true;
  return sight.floor !== null && isOnFloor(place, sight.floor);
}

/**
 * A choice as an account is shown it: Haid or Mandi wajib it may not see
 * is Izin, with no word of which.
 */
export function shownChoice(choice: FloorChoice, sees: boolean): FloorChoice {
  return isExcused(choice) && !sees ? "excused" : choice;
}

/** Whether the sight takes in every resident of this floor. */
export function seesFloor(sight: ReasonSight, floor: CommandedFloor): boolean {
  if (sight.dorms.includes(floor.dorm)) return true;
  const own = sight.floor;
  return own !== null && own.dorm === floor.dorm && own.floor === floor.floor;
}
