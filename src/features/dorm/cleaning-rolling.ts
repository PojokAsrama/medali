import { daysAfter } from "@/academic-periods/days-after";
import { daysBetween } from "@/academic-periods/days-between";
import { weekdayOf } from "@/academic-periods/weekdays";

/** How the places of a dorm move from room to room. */
export interface Rolling {
  /** The day of the week they move, 0 for Minggu; null for every day. */
  weekday: number | null;
  /** Whether they move to lower room numbers. */
  backward: boolean;
  /** How many rooms they move at a time; null for 7, or 5 where 7 is unfair. */
  jump: number | null;
}

/** A rolling with the day it starts, on which the places move. */
export interface DatedRolling extends Rolling {
  startsOn: string;
}

/**
 * The rollings staff set for a dorm, the earliest start first. Before the
 * first of them the places move as BAM does: `DEFAULT_ROLLING`.
 */
export type RollingPlan = readonly DatedRolling[];

const MONDAY = 1;
const DAYS_IN_WEEK = 7;
/** Any Senin: the default rolling is counted from it. */
const FIRST_MONDAY = "2000-01-03";
/** How many rooms a place moves unless staff pick: the first that is fair. */
const USUAL_JUMPS = [7, 5, 3];

export const DEFAULT_ROLLING: Rolling = {
  weekday: MONDAY,
  backward: false,
  jump: null,
};

/** A rolling with the days it holds: until the day before `until`. */
interface Stretch extends DatedRolling {
  /** The first day of the next rolling, or null for the last one. */
  until: string | null;
  /** Whether it is the default, which holds also before its first day. */
  isDefault: boolean;
}

function stretchesOf(plan: RollingPlan): Stretch[] {
  const all = [{ ...DEFAULT_ROLLING, startsOn: FIRST_MONDAY }, ...plan];
  return all.map((rolling, at) => ({
    ...rolling,
    until: all[at + 1]?.startsOn ?? null,
    isDefault: at === 0,
  }));
}

function holds({ startsOn, until, isDefault }: Stretch, day: string): boolean {
  return (isDefault || startsOn <= day) && (until === null || day < until);
}

function stretchOn(plan: RollingPlan, day: string): Stretch {
  const stretch = stretchesOf(plan).find((each) => holds(each, day));
  if (!stretch) throw new Error("Every day has a rolling.");
  return stretch;
}

/** The rolling of a dorm on a day. */
export function rollingOn(plan: RollingPlan, day: string): Rolling {
  const { weekday, backward, jump } = stretchOn(plan, day);
  return { weekday, backward, jump };
}

function daysApart({ weekday }: Rolling): number {
  return weekday === null ? 1 : DAYS_IN_WEEK;
}

/** How many times places moved in a stretch up to and with a day. */
function movesUntil(stretch: Stretch, day: string): number {
  return Math.floor(daysBetween(stretch.startsOn, day) / daysApart(stretch));
}

/** The day the places last moved, on or before a day. */
export function roundStart(plan: RollingPlan, day: string): string {
  const stretch = stretchOn(plan, day);
  const moves = movesUntil(stretch, day);
  return daysAfter(stretch.startsOn, moves * daysApart(stretch));
}

/** The day the places move next, after a day. */
export function nextRound(plan: RollingPlan, day: string): string {
  const stretch = stretchOn(plan, day);
  const next = daysAfter(roundStart(plan, day), daysApart(stretch));
  const { until } = stretch;
  return until !== null && until < next ? until : next;
}

/** The day itself when the places move on it, else the next one they do. */
export function roundFrom(plan: RollingPlan, day: string): string {
  return roundStart(plan, day) === day ? day : nextRound(plan, day);
}

function commonDivisor(one: number, other: number): number {
  return other === 0 ? one : commonDivisor(other, one % other);
}

/** Whether a jump brings every place to every room. */
function isFair(jump: number, rooms: number): boolean {
  return commonDivisor(jump, rooms) === 1;
}

/**
 * How many rooms on a place moves on a floor with this many rooms. A jump
 * that shares a divisor with the number of rooms would leave some rooms
 * without some places for good, so then it is the nearest one that does
 * not, the lower of two. Unless staff pick a jump it is 7, as BAM does so
 * a room does not get the bathrooms next to each other time after time,
 * then 5, then 3.
 */
export function jumpOn(jump: number | null, rooms: number): number {
  if (jump === null) {
    return USUAL_JUMPS.find((usual) => isFair(usual, rooms)) ?? 1;
  }
  for (let off = 0; off < jump; off++) {
    if (isFair(jump - off, rooms)) return jump - off;
    if (isFair(jump + off, rooms)) return jump + off;
  }
  return 1;
}

/**
 * How many rooms on a place is on a day after it moved each time since
 * `from`, on a floor with this many rooms: at least 0 and less than that.
 */
export function roomsMoved(
  plan: RollingPlan,
  from: string,
  day: string,
  rooms: number,
): number {
  let moved = 0;
  for (const stretch of stretchesOf(plan)) {
    const { startsOn, until, isDefault, backward, jump } = stretch;
    const before = daysAfter(startsOn, -1);
    const first = isDefault || from > before ? from : before;
    const last = until !== null && until <= day ? daysAfter(until, -1) : day;
    if (last <= first) continue;
    const moves = movesUntil(stretch, last) - movesUntil(stretch, first);
    moved += moves * jumpOn(jump, rooms) * (backward ? -1 : 1);
  }
  return ((moved % rooms) + rooms) % rooms;
}

/** The first day after `today` on which a rolling moves the places. */
function firstDayOf({ weekday }: Rolling, today: string): string {
  let day = daysAfter(today, 1);
  while (weekday !== null && weekdayOf(day) !== weekday) {
    day = daysAfter(day, 1);
  }
  return day;
}

/**
 * The plan once staff set a rolling: it starts on its first day after
 * `today`, in place of any that was still to start.
 */
export function withRolling(
  plan: RollingPlan,
  rolling: Rolling,
  today: string,
): DatedRolling[] {
  const started = plan.filter((each) => each.startsOn <= today);
  return [...started, { ...rolling, startsOn: firstDayOf(rolling, today) }];
}

/**
 * Where a start still to come goes when the plan changes: one set for the
 * next move stays with the next move, so no place is without a room
 * meanwhile. Any other start keeps its day.
 */
export function startAfterChange(
  startsOn: string,
  plans: { before: RollingPlan; after: RollingPlan },
  today: string,
): string {
  if (startsOn <= today) return startsOn;
  const isNext =
    roundFrom(plans.before, startsOn) === nextRound(plans.before, today);
  return isNext ? nextRound(plans.after, today) : startsOn;
}

/**
 * The start a new place can take at once: this round, or the next one when
 * that starts tomorrow, as the duties of today are made already.
 */
export function startAtOnce(plan: RollingPlan, today: string): string {
  const next = nextRound(plan, today);
  return next === daysAfter(today, 1) ? next : roundStart(plan, today);
}
