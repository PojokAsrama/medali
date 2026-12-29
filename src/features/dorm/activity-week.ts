import { daysAfter } from "@/academic-periods/days-after";
import { WEEKDAY_WORDS } from "@/academic-periods/weekday-words";
import { heldOn, takingPlaceOn, weekdayOf } from "./activity-days";
import type { ActivityCategory } from "./activity-ids";
import type { ActivityRow } from "./activity-row";
import { ORGANISER_WORDS, religionsWords } from "./activity-words";
import { type DayPart, saysPlace } from "./day-change";

/** One activity of a day of a week, as the screens show it. */
export interface WeekLine {
  id: string;
  /** The hours of the day, such as 05:30. */
  startTime: string;
  endTime: string;
  name: string;
  category: ActivityCategory;
  /** Its Tempat; empty for none. */
  location: string;
  /** Its place, its religions if it is for some only, and who leads it. */
  note: string;
  /** What a schedule message says about it on the day; none without one. */
  parts?: DayPart[];
}

/** One day of a week, Senin to Minggu. */
export interface WeekDay {
  day: string;
  weekday: string;
  lines: WeekLine[];
}

export const DAYS_IN_WEEK = 7;

/** The Senin of the week a day is in; Minggu ends a week. */
export function mondayOf(day: string): string {
  return daysAfter(day, -((weekdayOf(day) + 6) % 7));
}

/** What a resident reads under the name of an activity. */
export function noteOf(
  activity: Pick<
    ActivityRow,
    "location" | "religions" | "organiser" | "organiserName"
  >,
): string {
  const parts: string[] = [];
  if (activity.location !== "") parts.push(activity.location);
  if (activity.religions.length > 0) {
    parts.push(`Khusus ${religionsWords(activity.religions)}`);
  }
  const organiser = ORGANISER_WORDS[activity.organiser];
  parts.push(
    activity.organiserName === ""
      ? organiser
      : `${organiser} ${activity.organiserName}`,
  );
  return parts.join(" · ");
}

/** An activity with the hours of its day, as a line of that day. */
export function lineOf(activity: ActivityRow): WeekLine {
  // A row given here holds only the change of its own day: see `heldOn`.
  const parts = activity.dayChanges?.[0]?.parts;
  return {
    ...(parts && parts.length > 0 ? { parts } : {}),
    id: activity.id,
    startTime: activity.startTime,
    endTime: activity.endTime,
    name: activity.name,
    category: activity.category,
    location: parts?.[0]?.place || activity.location,
    note: noteOf(saysPlace(parts) ? { ...activity, location: "" } : activity),
  };
}

/** The days from Senin to Minggu of the week of `today`, each with its activities, earliest first. */
export function weekOf(rows: ActivityRow[], today: string): WeekDay[] {
  const monday = mondayOf(today);
  const week: WeekDay[] = [];
  for (let ahead = 0; ahead < DAYS_IN_WEEK; ahead++) {
    const day = daysAfter(monday, ahead);
    const held = takingPlaceOn(rows, day).map((row) => heldOn(row, day));
    week.push({
      day,
      weekday: WEEKDAY_WORDS[weekdayOf(day)] ?? "",
      lines: held.map(lineOf),
    });
  }
  return week;
}
