import { daysAfter } from "@/academic-periods/days-after";
import type { DormId } from "@/dorms/dorms";
import {
  isInCharge,
  type KapingTeam,
  membershipOn,
  patternTeam,
} from "./kaping-pattern";
import type { KapingMember } from "./kaping-store";

/** One in charge on a day. */
export interface InCharge {
  studentId: string;
  name: string;
  dorm: DormId;
  isKi: boolean;
}

/** One day of the schedule. */
export interface KapingDay {
  day: string;
  team: KapingTeam;
  /** Whether staff gave the day another team than the pattern does. */
  isChanged: boolean;
  /** The team first, then KI, each by name. */
  inCharge: InCharge[];
}

export function kapingDay(
  day: string,
  members: readonly KapingMember[],
  dayTeams: ReadonlyMap<string, KapingTeam>,
): KapingDay {
  const team = dayTeams.get(day) ?? patternTeam(day);
  const inCharge = members
    .filter(({ memberships }) => isInCharge(memberships, day, team))
    .map(({ studentId, name, dorm, memberships }) => ({
      studentId,
      name,
      dorm,
      isKi: membershipOn(memberships, day)?.group === "ki",
    }));
  return {
    day,
    team,
    isChanged: team !== patternTeam(day),
    inCharge: [
      ...inCharge.filter(({ isKi }) => !isKi),
      ...inCharge.filter(({ isKi }) => isKi),
    ],
  };
}

/** A number of days on end, from one on. */
export function daysOnEnd(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, at) => daysAfter(from, at));
}

/** How far ahead "Jadwal Anda" looks, and how many days it names. */
export const OWN_DAYS_AHEAD = 35;
const OWN_DAYS_SHOWN = 5;

/** The next days a Kaping is in charge, today included. */
export function ownDays(
  member: KapingMember,
  today: string,
  dayTeams: ReadonlyMap<string, KapingTeam>,
): string[] {
  return daysOnEnd(today, OWN_DAYS_AHEAD + 1)
    .filter((day) =>
      isInCharge(
        member.memberships,
        day,
        dayTeams.get(day) ?? patternTeam(day),
      ),
    )
    .slice(0, OWN_DAYS_SHOWN);
}
