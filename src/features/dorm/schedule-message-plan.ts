import { dormsReached } from "./activity-audience";
import { heldOn, takesPlaceOn } from "./activity-days";
import {
  type ActivityCategory,
  type Audience,
  TWO_DORMS,
} from "./activity-ids";
import type { ActivityRow } from "./activity-row";
import {
  type DayPart,
  MESSAGE_DORMS,
  type MessageDorm,
  partsFor,
} from "./day-change";
import type {
  MessageBlock,
  MessageFault,
  ReadMessage,
} from "./schedule-message-read";

/*
 * What a read message does to the schedule of its date. Used by the
 * screen for the live reading and by the server when it is sent.
 */

/** How long a new activity of a message is taken to last, in minutes. */
const NEW_ACTIVITY_MINUTES = 60;
const LAST_MINUTE = 23 * 60 + 59;

export const MESSAGE_DAY_PAST =
  "Tanggal ini sudah lewat, jadi tidak bisa diubah.";

export interface PlannedActivity {
  /** Null for one to add for this date. */
  activityId: string | null;
  /** True for one this or an earlier message of the date added. */
  isAdded: boolean;
  name: string;
  category: ActivityCategory;
  audience: Audience;
  startTime: string;
  endTime: string;
  parts: DayPart[];
}

export interface SchedulePlan {
  day: string | null;
  activities: PlannedActivity[];
  /** The activities of the date the message does not name. */
  unmentioned: ActivityRow[];
  faults: MessageFault[];
}

const CATEGORY_WORDS: [ActivityCategory, RegExp][] = [
  ["roll_call", /apel/],
  ["worship", /ibadah|salat|sholat|shalat|misa|doa|kebaktian|sembahyang/],
  ["sport", /olahraga|senam|lari|binsik/],
  ["cleaning", /bersih|piket/],
  ["character_building", /pembinaan|karakter|mentoring/],
  ["study_together", /belajar|literasi/],
  ["arts_and_culture", /seni|budaya/],
  ["meal", /makan|sarapan/],
];

export function categoryOf(name: string): ActivityCategory {
  const said = name.toLowerCase();
  const found = CATEGORY_WORDS.find(([, words]) => words.test(said));
  return found?.[0] ?? "other";
}

/** A name as two spellings of it are the same: "Sholat Maghrib", "Salat Magrib". */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(?(cipta bakti|dana rakca)\)?/g, "")
    .replace(/sholat|shalat|solat/g, "salat")
    .replace(/maghrib/g, "magrib")
    .replace(/[^a-z0-9]/g, "");
}

function minutesOf(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function timeAt(minutes: number): string {
  const at = Math.min(minutes, LAST_MINUTE);
  const hour = String(Math.floor(at / 60)).padStart(2, "0");
  return `${hour}:${String(at % 60).padStart(2, "0")}`;
}

/** The dorms of a message that an activity is for. */
function messageDormsOf(activity: ActivityRow): MessageDorm[] {
  const reached = dormsReached(activity);
  return MESSAGE_DORMS.filter((dorm) => reached.includes(dorm));
}

/** The activities a block speaks of: by name, and the closest by dorm. */
function matchesOf(
  block: MessageBlock,
  activities: readonly ActivityRow[],
): ActivityRow[] {
  const key = nameKey(block.name);
  const named = activities.filter((each) => nameKey(each.name) === key);
  const { dorm } = block;
  if (dorm === null) return named;
  const ofDorm = named.filter((each) => messageDormsOf(each).includes(dorm));
  const ofDormOnly = ofDorm.filter((each) => messageDormsOf(each).length === 1);
  return ofDormOnly.length > 0 ? ofDormOnly : ofDorm;
}

function partOf({ line, name, ...part }: MessageBlock): DayPart {
  return part;
}

/**
 * The hours attendance goes by: from the earliest time of the parts, to
 * the usual end when it is after the latest one, else that long after it.
 */
function hoursOf(
  parts: readonly DayPart[],
  usual: { startTime: string; endTime: string } | null,
  keepsUsual = false,
): { startTime: string; endTime: string } {
  const times = parts.map((part) => minutesOf(part.time));
  const latest = Math.max(...times);
  if (usual && keepsUsual) times.push(minutesOf(usual.startTime));
  const startTime = timeAt(Math.min(...times));
  if (usual && minutesOf(usual.endTime) > latest) {
    return { startTime, endTime: usual.endTime };
  }
  const length = usual
    ? minutesOf(usual.endTime) - minutesOf(usual.startTime)
    : NEW_ACTIVITY_MINUTES;
  return { startTime, endTime: timeAt(latest + length) };
}

function audienceOf(parts: readonly DayPart[]): Audience {
  const [first] = parts;
  const isOneDorm = parts.every((part) => part.dorm === first?.dorm);
  return isOneDorm && first?.dorm ? first.dorm : TWO_DORMS;
}

interface DayFactsOfPlan {
  /** Every activity that may take place on the date, without date changes. */
  activities: readonly ActivityRow[];
  /** The activities an earlier message of the date added. */
  addedIds: ReadonlySet<string>;
  today: string;
}

/** The activities of the date that are for a dorm a message speaks of. */
function heldFor(rows: readonly ActivityRow[], day: string): ActivityRow[] {
  return rows.filter(
    (row) => takesPlaceOn(row, day) && messageDormsOf(row).length > 0,
  );
}

export function planSchedule(
  read: ReadMessage,
  { activities, addedIds, today }: DayFactsOfPlan,
): SchedulePlan {
  const { day } = read;
  const faults = [...read.faults];
  const empty = { day, activities: [], unmentioned: [], faults };
  if (day === null) return empty;
  if (day < today) {
    faults.push({ line: 0, text: "", reason: MESSAGE_DAY_PAST });
    return empty;
  }
  const usual = activities.map((row) => ({ ...row, dayChanges: [] }));
  const held = heldFor(usual, day);
  const matched = new Map<string, DayPart[]>();
  const added = new Map<string, MessageBlock[]>();
  for (const block of read.blocks) {
    if (block.time === "") continue;
    const matches = matchesOf(block, held);
    for (const { id } of matches) {
      matched.set(id, [...(matched.get(id) ?? []), partOf(block)]);
    }
    if (matches.length > 0) continue;
    const off = usual.find(
      (row) =>
        row.daysOff.includes(day) && nameKey(row.name) === nameKey(block.name),
    );
    if (off) {
      const reason = `${off.name} ditandai tidak ada kegiatan pada tanggal ini.`;
      faults.push({ line: block.line, text: block.name, reason });
      continue;
    }
    const key = nameKey(block.name);
    added.set(key, [...(added.get(key) ?? []), block]);
  }

  const planned: PlannedActivity[] = [];
  for (const row of held) {
    const parts = matched.get(row.id);
    if (!parts) continue;
    const isAdded = addedIds.has(row.id);
    const { startTime, endTime } = heldOn(row, day);
    planned.push({
      activityId: row.id,
      isAdded,
      name: row.name,
      category: row.category,
      audience: isAdded ? audienceOf(parts) : row.audience,
      ...hoursOf(
        parts,
        isAdded ? null : { startTime, endTime },
        messageDormsOf(row).some((dorm) => partsFor(parts, dorm).length === 0),
      ),
      parts,
    });
  }
  for (const blocks of added.values()) {
    const parts = blocks.map(partOf);
    const name = blocks[0]?.name ?? "";
    planned.push({
      activityId: null,
      isAdded: true,
      name,
      category: categoryOf(name),
      audience: audienceOf(parts),
      ...hoursOf(parts, null),
      parts,
    });
  }
  for (const each of planned) {
    if (each.endTime <= each.startTime) {
      const reason = "Jam ini terlalu dekat tengah malam.";
      faults.push({ line: 0, text: each.name, reason });
    }
  }
  planned.sort((a, b) => a.startTime.localeCompare(b.startTime));
  const unmentioned = held.filter(
    (row) => !matched.has(row.id) && !addedIds.has(row.id),
  );
  return { day, activities: planned, unmentioned, faults };
}
