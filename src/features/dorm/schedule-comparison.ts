import type { Parsed } from "@/parsed";
import { shownDay } from "@/ui/day";
import type { ActivityInput } from "./activity-input";
import { UNKNOWN_STUDY_PROGRAM } from "./activity-messages";
import {
  CATEGORY_WORDS,
  hoursWords,
  placeWords,
  religionsWords,
  repeatWords,
  routineHoursWords,
  validityWords,
  WEEKDAY_WORDS,
} from "./activity-words";
import { daysOffToKeep, stillToCome } from "./days-off-kept";
import type { FileActivity } from "./schedule-file";

/*
 * What a schedule file of BAM vercel would do to the activities Medali
 * has, apart from the database.
 */

export const REMOVED_IN_MEDALI = "Sudah dihapus di Medali.";
export const TWO_WITH_THE_NAME =
  "Ada lebih dari satu kegiatan rutin dengan nama ini di Medali. Ubah atau hapus salah satunya dulu.";

/** A repeating activity Medali has, as it is now. */
export interface KeptActivity {
  id: string;
  /** The kode_kegiatan of BAM vercel, or null for one made by form. */
  bamCode: string | null;
  isRemoved: boolean;
  /** What it holds, with every day off. */
  input: ActivityInput;
}

/** What the activities of a file are compared with. */
export interface ScheduleFacts {
  kept: readonly KeptActivity[];
  /** The study programs there are. */
  studyProgramIds: ReadonlySet<number>;
  /** The day on campus. */
  today: string;
}

/** One thing a file changes of an activity, as the screen says it. */
export interface ScheduleChange {
  what: string;
  before: string;
  after: string;
}

/** What saving would do with one activity of a file. */
export type ScheduleOutcome =
  | { result: "new"; input: ActivityInput }
  | {
      result: "changed";
      id: string;
      input: ActivityInput;
      changes: ScheduleChange[];
      /** Whether more than its code and its days off changes. */
      hasNewValues: boolean;
    }
  | { result: "same" }
  | { result: "skipped"; reason: string };

export interface ComparedActivity {
  row: number;
  code: string;
  name: string;
  outcome: ScheduleOutcome;
}

const DAYS_AND_HOURS = "Hari dan waktu";

function skipped(reason: string): ScheduleOutcome {
  return { result: "skipped", reason };
}

/**
 * The hours of each day of the week, so two ways to write one schedule
 * count as the same. An activity of a date in the month is told by that.
 */
function scheduleOf(input: ActivityInput): string {
  if (input.pattern === "monthly") return repeatWords(input);
  const days = WEEKDAY_WORDS.map((_, weekday) => {
    const isHeld =
      input.pattern === "daily" || input.weekdays.includes(weekday);
    if (!isHeld) return "-";
    const other = input.otherHours.find((row) =>
      row.weekdays.includes(weekday),
    );
    const { startTime, endTime } = other ?? input;
    return hoursWords(startTime, endTime);
  });
  return days.join(" ");
}

export function daysAndHoursWords(input: ActivityInput): string {
  return `${repeatWords(input)}, ${routineHoursWords(input)}`;
}

function daysOffWords(input: ActivityInput, today: string): string {
  const days = stillToCome(input.daysOff, today);
  return days.length === 0 ? "-" : days.map(shownDay).join(", ");
}

/** What a file changes of the values an activity shows. */
function changedValues(
  before: ActivityInput,
  after: ActivityInput,
): ScheduleChange[] {
  const said = (
    what: string,
    words: (input: ActivityInput) => string,
  ): ScheduleChange => ({ what, before: words(before), after: words(after) });
  const values = [
    said("Nama", (input) => input.name),
    said("Kategori", (input) => CATEGORY_WORDS[input.category]),
    said("Lokasi", (input) => placeWords(input.location)),
    said("Agama peserta", (input) => religionsWords(input.religions)),
    said("Berlaku", (input) => validityWords(input.startsOn, input.endsOn)),
  ].filter((change) => change.before !== change.after);
  if (scheduleOf(before) === scheduleOf(after)) return values;
  return [said(DAYS_AND_HOURS, daysAndHoursWords), ...values];
}

/** What a kept activity becomes: what a file does not hold stays as it is. */
function mergedInput(
  kept: ActivityInput,
  read: ActivityInput,
  today: string,
): Parsed<ActivityInput> {
  const daysOff = daysOffToKeep(kept.daysOff, read.daysOff, today);
  if (!daysOff.ok) return daysOff;
  return {
    ok: true,
    value: {
      ...kept,
      name: read.name,
      category: read.category,
      location: read.location,
      pattern: read.pattern,
      weekdays: read.weekdays,
      monthDay: read.monthDay,
      startsOn: read.startsOn,
      endsOn: read.endsOn,
      startTime: read.startTime,
      endTime: read.endTime,
      otherHours: read.otherHours,
      religions: read.religions,
      daysOff: daysOff.value,
    },
  };
}

function compareWith(
  kept: KeptActivity,
  code: string,
  read: ActivityInput,
  facts: ScheduleFacts,
): ScheduleOutcome {
  const { today, studyProgramIds } = facts;
  const merged = mergedInput(kept.input, read, today);
  if (!merged.ok) return skipped(merged.error);
  const input = merged.value;
  const values = changedValues(kept.input, input);
  const daysOff = {
    what: "Hari tanpa kegiatan",
    before: daysOffWords(kept.input, today),
    after: daysOffWords(input, today),
  };
  const changes = [
    ...(kept.bamCode === null
      ? [{ what: "Kode BAM", before: "-", after: code }]
      : []),
    ...values,
    ...(daysOff.before === daysOff.after ? [] : [daysOff]),
  ];
  if (changes.length === 0) return { result: "same" };
  if (!input.studyProgramIds.every((id) => studyProgramIds.has(id))) {
    return skipped(UNKNOWN_STUDY_PROGRAM.error);
  }
  return {
    result: "changed",
    id: kept.id,
    input,
    changes,
    hasNewValues: values.length > 0,
  };
}

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Says for each activity of a file whether it is new, changed, the same
 * or skipped. It is the kept one with its code; or else the one repeating
 * activity made by form with its name, which then takes the code and is
 * taken once. One that was removed is skipped, by its code or its name.
 */
export function compareSchedule(
  activities: readonly FileActivity[],
  facts: ScheduleFacts,
): ComparedActivity[] {
  const byCode = new Map(facts.kept.map((kept) => [kept.bamCode, kept]));
  const byForm = facts.kept.filter((kept) => kept.bamCode === null);
  const taken = new Set<string>();

  function outcomeOf({ code, read }: FileActivity): ScheduleOutcome {
    if (!read.ok) return skipped(read.error);
    const known = byCode.get(code);
    if (known?.isRemoved) return skipped(REMOVED_IN_MEDALI);
    if (known) return compareWith(known, code, read.value, facts);
    const sameName = byForm.filter(
      (kept) => nameKey(kept.input.name) === nameKey(read.value.name),
    );
    const named = sameName.filter(
      (kept) => !kept.isRemoved && !taken.has(kept.id),
    );
    if (named.length > 1) return skipped(TWO_WITH_THE_NAME);
    const [match] = named;
    if (match === undefined) {
      const isRemoved = sameName.some((kept) => kept.isRemoved);
      if (isRemoved) return skipped(REMOVED_IN_MEDALI);
      return { result: "new", input: read.value };
    }
    taken.add(match.id);
    return compareWith(match, code, read.value, facts);
  }

  return activities.map((activity) => ({
    row: activity.row,
    code: activity.code,
    name: activity.name,
    outcome: outcomeOf(activity),
  }));
}
