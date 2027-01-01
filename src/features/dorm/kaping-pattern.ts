import { daysAfter } from "@/academic-periods/days-after";
import { weekdayOf } from "@/academic-periods/weekdays";

/*
 * Who is in charge on a day: the team by the pattern of the BAM, and the
 * Kaping of KI on days of their own. Read in the browser too, so nothing
 * here may take from the database code.
 */

export const KAPING_TEAMS = ["a", "b", "c", "d", "e"] as const;
export type KapingTeam = (typeof KAPING_TEAMS)[number];

/** A team, or KI, who are in charge on days of their own. */
export const KAPING_GROUPS = [...KAPING_TEAMS, "ki"] as const;
export type KapingGroup = (typeof KAPING_GROUPS)[number];

/** The Sabtu the turns of the weekends are counted from. */
const FIRST_SATURDAY = "2027-01-02";

/** The teams of Sabtu and Minggu, one pair a weekend. */
const WEEKENDS = [
  ["a", "b"],
  ["c", "d"],
  ["a", "e"],
  ["b", "c"],
  ["d", "e"],
] as const satisfies readonly (readonly [KapingTeam, KapingTeam])[];

const MS_A_DAY = 24 * 60 * 60 * 1000;
const SUNDAY = 0;

function daysBetween(from: string, to: string): number {
  const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
  return Math.round((at(to) - at(from)) / MS_A_DAY);
}

/** The team in charge on a day by the pattern. */
export function patternTeam(day: string): KapingTeam {
  const weekday = weekdayOf(day);
  const onWorkday = KAPING_TEAMS[weekday - 1];
  if (onWorkday !== undefined) return onWorkday;
  const isSunday = weekday === SUNDAY;
  const saturday = isSunday ? daysAfter(day, -1) : day;
  const weeks = daysBetween(FIRST_SATURDAY, saturday) / 7;
  const turn = ((weeks % WEEKENDS.length) + WEEKENDS.length) % WEEKENDS.length;
  const pair = WEEKENDS[turn] ?? WEEKENDS[0];
  return isSunday ? pair[1] : pair[0];
}

/** "Tim A", or "KI". */
export function groupWords(group: KapingGroup): string {
  return group === "ki" ? "KI" : `Tim ${group.toUpperCase()}`;
}

/** The team of a Kaping from a day on; no group for none. */
export interface Membership {
  startsOn: string;
  group: KapingGroup | null;
  /** For KI: the days of the week in charge, 0 for Minggu. */
  weekdays: number[];
}

/** The one of a day: with the latest start on or before it. */
export function membershipOn(
  memberships: readonly Membership[],
  day: string,
): Membership | null {
  let found: Membership | null = null;
  for (const each of memberships) {
    if (each.startsOn > day) continue;
    if (found === null || each.startsOn > found.startsOn) found = each;
  }
  return found;
}

/** Whether a Kaping is in charge on a day that `team` has. */
export function isInCharge(
  memberships: readonly Membership[],
  day: string,
  team: KapingTeam,
): boolean {
  const on = membershipOn(memberships, day);
  if (on === null || on.group === null) return false;
  if (on.group === "ki") return on.weekdays.includes(weekdayOf(day));
  return on.group === team;
}
