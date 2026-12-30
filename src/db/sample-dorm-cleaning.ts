import { daysAfter } from "@/academic-periods/days-after";
import type {
  CleaningResult,
  CleaningStatus,
} from "@/features/dorm/cleaning-ids";
import { repeatDay } from "@/features/dorm/cleaning-repeat-day";

/** How many days before the day the sample duties reach. */
const DAYS_BEFORE = 3;

/** How many duties of each sample day are judged, the first ones. */
const JUDGED_PER_DAY = 4;

/** Every this many duties in turn, one is judged Tidak memenuhi. */
const NOT_MET_EVERY = 5;

/** The Catatan of a sample Tidak memenuhi, as the prototype has it. */
export const SAMPLE_NOT_MET_NOTE = "Masih ada sampah dan lantai belum dipel.";

/** A place with the number of the room whose turn it is on a day. */
export interface SampleTurn {
  place: string;
  roomNumber: string;
}

export interface SampleDuty {
  day: string;
  place: string;
  roomNumber: string;
  status: CleaningStatus;
  result: CleaningResult | null;
  /** The place in the list of the duty this one repeats, or null. */
  repeatOf: number | null;
}

/**
 * Where a sample duty stands, by its place in the list of its day: the
 * first few are validated, but the first of yesterday, which waits for
 * Pengelola Asrama, and the others were not judged; every fifth judged one
 * in turn is Tidak memenuhi.
 */
function outcomeOf(
  daysBefore: number,
  at: number,
): Pick<SampleDuty, "status" | "result"> {
  if (at >= JUDGED_PER_DAY) return { status: "scheduled", result: null };
  if (daysBefore === 1 && at === 0) return { status: "judged", result: "met" };
  const turn = (DAYS_BEFORE - daysBefore) * JUDGED_PER_DAY + at;
  const result = turn % NOT_MET_EVERY === 2 ? "not_met" : "met";
  return { status: "validated", result };
}

/**
 * The "Pembersihan ulang" of each validated Tidak memenuhi: the same place
 * and room, on the next day its place is free, as the duty was validated
 * on its own day.
 */
function repeatsOf(duties: readonly SampleDuty[]): SampleDuty[] {
  const all = [...duties];
  duties.forEach((duty, index) => {
    if (duty.status !== "validated" || duty.result !== "not_met") return;
    const taken = all
      .filter((each) => each.place === duty.place)
      .map((each) => each.day);
    all.push({
      ...duty,
      day: repeatDay(duty.day, taken),
      status: "scheduled",
      result: null,
      repeatOf: index,
    });
  });
  return all.slice(duties.length);
}

/**
 * One duty for each turn of each of the three days before `today`, as the
 * app makes them, with the judgements of the first few of each day and
 * the repeats of those that were not met. No turns give no duties.
 */
export function sampleCleaningDuties(
  today: string,
  turnsOn: (day: string) => readonly SampleTurn[],
): SampleDuty[] {
  const duties: SampleDuty[] = [];
  for (let before = DAYS_BEFORE; before > 0; before -= 1) {
    const day = daysAfter(today, -before);
    turnsOn(day).forEach((turn, at) => {
      duties.push({ day, ...turn, ...outcomeOf(before, at), repeatOf: null });
    });
  }
  return [...duties, ...repeatsOf(duties)];
}
