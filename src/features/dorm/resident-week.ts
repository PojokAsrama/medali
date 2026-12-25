import { daysAfter } from "@/academic-periods/days-after";
import { WEEKDAY_WORDS } from "@/academic-periods/weekday-words";
import { heldOn, takingPlaceOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { hoursWords, ORGANISER_WORDS, religionsWords } from "./activity-words";

/** One activity of a day in "Jadwal harian", as the screen shows it. */
export interface WeekLine {
  id: string;
  hours: string;
  name: string;
  /** Its place, its religions if it is for some only, and who leads it. */
  note: string;
}

/** One day of "Jadwal harian", Senin to Minggu. */
export interface WeekDay {
  day: string;
  weekday: string;
  lines: WeekLine[];
}

const DAYS_IN_WEEK = 7;

/** The Senin of the week a day is in; Minggu ends a week. */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return daysAfter(day, -((weekday + 6) % 7));
}

/** What "Jadwal harian" says under the name of an activity. */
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

function lineOf(activity: ActivityRow): WeekLine {
  return {
    id: activity.id,
    hours: hoursWords(activity.startTime, activity.endTime),
    name: activity.name,
    note: noteOf(activity),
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
      weekday: WEEKDAY_WORDS[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? "",
      lines: held.map(lineOf),
    });
  }
  return week;
}
