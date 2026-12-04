import type { DormId } from "@/dorms/dorms";
import type { CountMark, MarkReason } from "./count-ids";

/*
 * What a floor commander chooses for each resident in "Presensi lantai".
 * Read by the screen parts in the browser, so nothing here may take from
 * the database code.
 */

export type FloorChoice = "present" | "absent" | MarkReason;

/** The choice of each resident, by student; one left out is Tidak hadir. */
export type FloorChoices = Record<string, FloorChoice>;

export const FLOOR_CHOICE_WORDS: Record<FloorChoice, string> = {
  present: "Hadir",
  late: "Telat",
  absent: "Tidak hadir",
  menstruation: "Haid",
  ghusl: "Mandi wajib",
};

/** Haid and Mandi wajib, which count as Izin: neither Hadir nor Tidak hadir. */
export const EXCUSED_REASONS = ["menstruation", "ghusl"] as const;

/** At most this many Mandi wajib per resident in a calendar month. */
export const GHUSL_MONTHLY_LIMIT = 2;

/** Whether a reason or a choice counts as Izin. */
export function isExcused(reason: FloorChoice | undefined): boolean {
  return EXCUSED_REASONS.some((excused) => excused === reason);
}

/** Haid is for the residents of Cipta Bakti, putri. */
const MENSTRUATION_DORM: DormId = "cipta_bakti";

/** Mandi wajib is for the residents of Dana Rakca, putra. */
const GHUSL_DORM: DormId = "dana_rakca";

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
export function markOfChoice(choice: FloorChoice): CountMark {
  if (choice === "present") return { isAbsent: false, note: "" };
  if (choice === "absent") return { isAbsent: true, note: "" };
  return { isAbsent: false, note: "", reason: choice };
}

/** The choice a kept mark stands for. */
export function choiceOfMark(mark: CountMark): FloorChoice {
  if (mark.reason !== undefined) return mark.reason;
  return mark.isAbsent ? "absent" : "present";
}
