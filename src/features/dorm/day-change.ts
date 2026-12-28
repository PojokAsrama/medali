import type { Religion } from "@/religions";

/*
 * What a pasted schedule message changes about an activity on one date.
 * Read by the screen parts in the browser too, so nothing here may take
 * from the database code.
 */

/** The dorms a schedule message names. */
export const MESSAGE_DORMS = ["dana_rakca", "cipta_bakti"] as const;

export type MessageDorm = (typeof MESSAGE_DORMS)[number];

/** What the time of a schedule message stands for. */
export type TimeKind = "late_limit" | "come_down_limit" | "start";

export const TIME_KIND_WORDS: Record<TimeKind, string> = {
  late_limit: "Batas keterlambatan",
  come_down_limit: "Batas turun",
  start: "Mulai",
};

export interface ReligionPlace {
  religions: Religion[];
  place: string;
}

export interface MessageLink {
  /** What the message wrote before the address; empty for none. */
  label: string;
  url: string;
}

/** What one block of a message says about an activity. */
export interface DayPart {
  /** Null for both dorms. */
  dorm: MessageDorm | null;
  /** The hour and minute, such as 04:20. */
  time: string;
  timeKind: TimeKind;
  place: string;
  religionPlaces: ReligionPlace[];
  clothes: string;
  links: MessageLink[];
  /** "Deadline submit", or null. */
  deadline: string | null;
}

/** The change of one activity on one date. */
export interface DayChange {
  day: string;
  /** The hours attendance goes by on the date; null when it is cancelled. */
  startTime: string | null;
  endTime: string | null;
  /** "Ditiadakan". */
  isCancelled: boolean;
  parts: DayPart[];
}

/** The change of a date among those of an activity, or null. */
export function changeOn(
  changes: readonly DayChange[] | undefined,
  day: string,
): DayChange | null {
  return changes?.find((change) => change.day === day) ?? null;
}

/** Whether the lines of a message give a place of their own. */
export function saysPlace(parts: readonly DayPart[] | undefined): boolean {
  return Boolean(
    parts?.some((part) => part.place || part.religionPlaces.length > 0),
  );
}

/**
 * The time of an activity as the schedule shows it: the words of the
 * message with their times when one changed the date, else its hours.
 */
export function timeWords(
  hours: string,
  parts: readonly DayPart[] | undefined,
): string {
  if (!parts || parts.length === 0) return hours;
  return parts
    .map((part) => `${TIME_KIND_WORDS[part.timeKind]} ${part.time}`)
    .join(" / ");
}

/** The parts a resident of a dorm reads; every part without a dorm given. */
export function partsFor(
  parts: readonly DayPart[],
  dorm: string | null,
): DayPart[] {
  if (dorm === null) return [...parts];
  return parts.filter((part) => part.dorm === null || part.dorm === dorm);
}
