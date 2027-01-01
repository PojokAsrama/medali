import { daysAfter } from "@/academic-periods/days-after";
import { isDay } from "@/db/is-day";
import type { Parsed } from "@/parsed";
import { KAPING_START_BAD, KI_NEEDS_DAYS } from "./kaping-messages";
import {
  KAPING_GROUPS,
  KAPING_TEAMS,
  type KapingGroup,
  type KapingTeam,
  type Membership,
} from "./kaping-pattern";

/** How many days ahead a change may start. */
export const KAPING_START_DAYS_MAX = 366;

/** What is chosen for a Kaping: a team, KI with its days, or none. */
export type KapingChoice = Pick<Membership, "group" | "weekdays">;

export const NO_TEAM: KapingChoice = { group: null, weekdays: [] };

/** A choice as one text, to see whether it is still the same: "a", "ki:1,2" or "". */
export function choiceKey({ group, weekdays }: KapingChoice): string {
  if (group === null) return "";
  if (group !== "ki") return group;
  return `ki:${[...weekdays].sort((a, b) => a - b).join(",")}`;
}

/** The last team set as the screen showed it: its start and its choice. */
export function seenKey(last: Membership | undefined): string {
  return last === undefined ? "" : `${last.startsOn} ${choiceKey(last)}`;
}

export function isKapingTeam(sent: string): sent is KapingTeam {
  return KAPING_TEAMS.some((team) => team === sent);
}

function isKapingGroup(sent: string): sent is KapingGroup {
  return KAPING_GROUPS.some((group) => group === sent);
}

const WEEKDAY = /^[0-6]$/;

/** The choice of one row as sent, or null for one that is not understood. */
export function parseChoice(
  group: string,
  weekdays: readonly string[],
): Parsed<KapingChoice> | null {
  if (group === "") return { ok: true, value: NO_TEAM };
  if (!isKapingGroup(group)) return null;
  if (group !== "ki") return { ok: true, value: { group, weekdays: [] } };
  if (!weekdays.every((day) => WEEKDAY.test(day))) return null;
  const days = [...new Set(weekdays.map(Number))].sort((a, b) => a - b);
  if (days.length === 0) return KI_NEEDS_DAYS;
  return { ok: true, value: { group, weekdays: days } };
}

/** The day a change starts: today or later, a year ahead at most. */
export function parseKapingStart(sent: string, today: string): Parsed<string> {
  const isFine =
    isDay(sent) &&
    sent >= today &&
    sent <= daysAfter(today, KAPING_START_DAYS_MAX);
  return isFine ? { ok: true, value: sent } : KAPING_START_BAD;
}
