import { isDay } from "@/db/is-day";
import { readTitledRows, type TitledFile } from "@/files/titled-rows";
import type { Parsed } from "@/parsed";
import { RELIGIONS, type Religion } from "@/religions";
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  TWO_DORMS,
} from "./activity-ids";
import {
  type ActivityInput,
  parseActivity,
  type SentActivity,
} from "./activity-input";
import {
  CATEGORY_WORDS,
  RELIGION_WORDS,
  WEEKDAY_WORDS,
} from "./activity-words";
import { HOUR_AND_MINUTE } from "./other-hours-input";
import {
  BAM_CODE_MAX_LENGTH,
  SCHEDULE_FILE_COLUMNS,
  type ScheduleFileColumn,
} from "./schedule-file-columns";

/*
 * The rules that read a schedule file of BAM vercel, activity by
 * activity, apart from the database.
 */

export const NO_CODE = "kode_kegiatan kosong.";
export const CODE_TOO_LONG = `kode_kegiatan paling banyak ${BAM_CODE_MAX_LENGTH} karakter.`;
export const UNKNOWN_CATEGORY = `Kategori tidak dikenali. Tulis salah satu: ${ACTIVITY_CATEGORIES.map(
  (category) => CATEGORY_WORDS[category],
).join(", ")}.`;
export const UNKNOWN_RELIGION = `Agama tidak dikenali. Tulis ${RELIGIONS.map(
  (religion) => RELIGION_WORDS[religion],
).join(", ")}, atau kosongkan untuk Semua agama.`;
export const BAD_WEEKDAYS =
  "Hari tidak valid. Tulis 0 (Minggu) sampai 6 (Sabtu), pisahkan dengan titik koma.";
export const BAD_DAYS_OFF =
  "tanpa_kegiatan berisi tanggal yang tidak benar. Tulis YYYY-MM-DD, pisahkan dengan titik koma.";
export const ROWS_DIFFER =
  "Baris dengan kode yang sama hanya boleh berbeda di hari, mulai dan selesai.";
export const TWO_ROWS_EVERY_DAY =
  "Isi hari pada baris jam lain: hanya satu baris boleh berlaku setiap hari.";
export const EXTRA_CELLS =
  "Baris punya isi di luar kolom yang ada. Pisahkan beberapa tanggal dengan titik koma, dan beri tanda kutip pada teks yang berisi koma.";
export const BAD_START = "Isi jam mulai, misalnya 16:00.";
export const BAD_END = "Isi jam selesai, misalnya 17:30.";
export const END_BEFORE_START = "Jam selesai harus setelah jam mulai.";

type ScheduleCells = Record<ScheduleFileColumn, string>;

/** A filled row of a schedule file. `row` is its number in the file, from 1. */
export interface ScheduleLine {
  row: number;
  cells: ScheduleCells;
  /** Whether it fills a cell beyond the columns, as an unquoted comma does. */
  overflows: boolean;
}

/** One activity of a schedule file: what it would be as a new one, or why not. */
export interface FileActivity {
  /** The row it starts on, or the first row that is wrong. */
  row: number;
  code: string;
  name: string;
  read: Parsed<ActivityInput>;
}

/** How a schedule file is read: by its titles, or in the template's order. */
const SCHEDULE_FILE: TitledFile = {
  columns: SCHEDULE_FILE_COLUMNS,
  optional: [],
  startsRecord: () => false,
  noun: "jadwal",
};

/** The columns every row of one activity holds the same. */
const SHARED_COLUMNS = SCHEDULE_FILE_COLUMNS.map(({ title }) => title).filter(
  (title) => !["hari", "mulai", "selesai"].includes(title),
);

/** What an activity gets for what a file does not hold. */
const NEW_ACTIVITY = {
  monthDay: "",
  day: "",
  organiser: "bam",
  organiserName: "",
  audience: TWO_DORMS,
  allStudyPrograms: true,
  studyProgramIds: [],
  isRequired: true,
  byFloorCommanders: false,
  allowsMenstruation: false,
  allowsGhusl: false,
  lateTypeId: "",
  absentTypeId: "",
  rundownTimes: [],
  rundownActivities: [],
} satisfies Partial<SentActivity>;

function refused(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

/** Reads a schedule file into its filled rows. */
export function readScheduleFile(text: string): Parsed<ScheduleLine[]> {
  const rows = readTitledRows(text, SCHEDULE_FILE);
  if (!rows.ok) return rows;
  const lines = rows.value.map(({ row, cells, overflows }) => {
    const named = SCHEDULE_FILE_COLUMNS.map(
      ({ title }, place) => [title, cells[place] ?? ""] as const,
    );
    return {
      row,
      cells: Object.fromEntries(named) as ScheduleCells,
      overflows,
    };
  });
  return { ok: true, value: lines };
}

/** The texts of a cell that holds several, split by a semicolon. */
function severalOf(cell: string): string[] {
  const texts = cell.split(";").map((text) => text.trim());
  return texts.filter((text) => text !== "");
}

function isSameText(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function categoryOf(cell: string): ActivityCategory | undefined {
  return ACTIVITY_CATEGORIES.find((category) =>
    isSameText(CATEGORY_WORDS[category], cell),
  );
}

function religionOf(name: string): Religion | undefined {
  return RELIGIONS.find((religion) =>
    isSameText(RELIGION_WORDS[religion], name),
  );
}

/** The days of the week a row is for; none for every day. */
function weekdaysOf(line: ScheduleLine): string[] {
  return severalOf(line.cells.hari);
}

/** Why a row is wrong by itself, or null. */
function wrongAlone(line: ScheduleLine): string | null {
  const { mulai, selesai } = line.cells;
  if (line.overflows) return EXTRA_CELLS;
  if (!weekdaysOf(line).every((day) => /^[0-6]$/.test(day))) {
    return BAD_WEEKDAYS;
  }
  if (!HOUR_AND_MINUTE.test(mulai)) return BAD_START;
  if (!HOUR_AND_MINUTE.test(selesai)) return BAD_END;
  return selesai > mulai ? null : END_BEFORE_START;
}

/** The first row that is wrong by itself or beside the first one, and why. */
function wrongRow(
  lines: readonly ScheduleLine[],
): { row: number; error: string } | null {
  const [first] = lines;
  let hasEveryDay = false;
  const seen = new Set<string>();
  for (const line of lines) {
    const { row, cells } = line;
    const error = wrongAlone(line);
    if (error) return { row, error };
    const differs = SHARED_COLUMNS.some(
      (title) => cells[title] !== first?.cells[title],
    );
    if (differs) return { row, error: ROWS_DIFFER };
    const weekdays = weekdaysOf(line);
    if (weekdays.length === 0) {
      if (hasEveryDay) return { row, error: TWO_ROWS_EVERY_DAY };
      hasEveryDay = true;
    }
    for (const weekday of weekdays) {
      if (seen.has(weekday)) {
        const words = WEEKDAY_WORDS[Number(weekday)];
        return { row, error: `${words} ada di lebih dari satu baris.` };
      }
    }
    for (const weekday of weekdays) seen.add(weekday);
  }
  return null;
}

/** The days, hours and other hours of an activity, as its form sends them. */
function daysOf(main: ScheduleLine, others: readonly ScheduleLine[]) {
  const all = new Set([main, ...others].flatMap(weekdaysOf));
  const isDaily =
    weekdaysOf(main).length === 0 || all.size === WEEKDAY_WORDS.length;
  return {
    pattern: isDaily ? "daily" : "weekly",
    weekdays: isDaily ? [] : [...all],
    startTime: main.cells.mulai,
    endTime: main.cells.selesai,
    otherWeekdays: others.flatMap((line, place) =>
      weekdaysOf(line).map((weekday) => `${place}:${weekday}`),
    ),
    otherStartTimes: others.map((line) => line.cells.mulai),
    otherEndTimes: others.map((line) => line.cells.selesai),
  };
}

/**
 * Checks the rows of one activity by the rules of its form. The row for
 * every day, or else the first, gives its hours and the others its "Jam
 * lain". Days off before `today` are left out: a file changes nothing of
 * the days gone by.
 */
function readActivity(
  lines: readonly ScheduleLine[],
  today: string,
): Parsed<ActivityInput> {
  const main = lines.find((line) => weekdaysOf(line).length === 0) ?? lines[0];
  if (main === undefined) return refused(NO_CODE);
  const { cells } = main;
  const category = categoryOf(cells.kategori);
  if (category === undefined) return refused(UNKNOWN_CATEGORY);
  const religions = severalOf(cells.agama).map(religionOf);
  if (religions.includes(undefined)) return refused(UNKNOWN_RELIGION);
  const daysOff = severalOf(cells.tanpa_kegiatan);
  if (!daysOff.every(isDay)) return refused(BAD_DAYS_OFF);
  return parseActivity({
    ...NEW_ACTIVITY,
    ...daysOf(
      main,
      lines.filter((line) => line !== main),
    ),
    name: cells.nama,
    category,
    location: cells.lokasi,
    startsOn: cells.berlaku_mulai,
    endsOn: cells.berlaku_sampai,
    allReligions: religions.length === 0,
    religions: religions.filter((religion) => religion !== undefined),
    daysOff: daysOff.filter((day) => day >= today),
  });
}

function fileActivity(
  lines: readonly [ScheduleLine, ...ScheduleLine[]],
  today: string,
): FileActivity {
  const [{ row, cells }] = lines;
  const named = { row, code: cells.kode_kegiatan, name: cells.nama };
  if (cells.kode_kegiatan === "") return { ...named, read: refused(NO_CODE) };
  if (cells.kode_kegiatan.length > BAM_CODE_MAX_LENGTH) {
    return { ...named, read: refused(CODE_TOO_LONG) };
  }
  const wrong = wrongRow(lines);
  if (wrong) return { ...named, row: wrong.row, read: refused(wrong.error) };
  return { ...named, read: readActivity(lines, today) };
}

/**
 * The activities of a schedule file, in the order they start in it. The
 * rows with one kode_kegiatan are one activity, and one wrong row makes
 * the whole activity wrong. A row without a code stands by itself.
 */
export function activitiesOfFile(
  lines: readonly ScheduleLine[],
  today: string,
): FileActivity[] {
  const groups = new Map<string, [ScheduleLine, ...ScheduleLine[]]>();
  for (const line of lines) {
    const code = line.cells.kode_kegiatan;
    const key = code === "" ? `row ${line.row}` : `code ${code}`;
    const group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  return [...groups.values()].map((group) => fileActivity(group, today));
}
