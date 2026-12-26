import { shortLine } from "@/files/csv-file";
import { shownDay } from "@/ui/day";
import type { ActivityInput } from "./activity-input";
import {
  CATEGORY_WORDS,
  placeWords,
  religionsWords,
  validityWords,
} from "./activity-words";
import {
  type ComparedActivity,
  daysAndHoursWords,
  type ScheduleOutcome,
} from "./schedule-comparison";

const SHOWN_LENGTH = 100;

export type ScheduleResult = ScheduleOutcome["result"];

/** An activity of a picked file as the preview shows it. */
export interface SchedulePreviewRow {
  row: number;
  code: string;
  name: string;
  result: ScheduleResult;
  /** What a new one holds, what changes, or why it is skipped. */
  lines: string[];
}

/** What the screen shows of a checked schedule file, before anything is saved. */
export interface SchedulePreview {
  /** How many activities "Simpan" would keep: the new and the changed ones. */
  ready: number;
  counts: Record<ScheduleResult, number>;
  rows: SchedulePreviewRow[];
}

function newWords(input: ActivityInput): string[] {
  const about = [
    CATEGORY_WORDS[input.category],
    placeWords(input.location),
    religionsWords(input.religions),
  ];
  const lines = [
    daysAndHoursWords(input),
    about.join(" · "),
    `Berlaku ${validityWords(input.startsOn, input.endsOn)}`,
  ];
  if (input.daysOff.length === 0) return lines;
  const daysOff = input.daysOff.map(shownDay).join(", ");
  return [...lines, `Hari tanpa kegiatan: ${daysOff}`];
}

function linesOf(outcome: ScheduleOutcome): string[] {
  if (outcome.result === "new") return newWords(outcome.input);
  if (outcome.result === "skipped") return [outcome.reason];
  if (outcome.result === "same") return [];
  return outcome.changes.map(
    ({ what, before, after }) => `${what}: ${before} → ${after}`,
  );
}

/** Every activity of a file, in its order, with what saving would do. */
export function schedulePreviewOf(
  compared: readonly ComparedActivity[],
): SchedulePreview {
  const counts = { new: 0, changed: 0, same: 0, skipped: 0 };
  for (const { outcome } of compared) counts[outcome.result] += 1;
  return {
    ready: counts.new + counts.changed,
    counts,
    rows: compared.map(({ row, code, name, outcome }) => ({
      row,
      code: shortLine(code, SHOWN_LENGTH),
      name: shortLine(name, SHOWN_LENGTH),
      result: outcome.result,
      lines: linesOf(outcome),
    })),
  };
}
