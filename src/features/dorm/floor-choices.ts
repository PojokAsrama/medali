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
