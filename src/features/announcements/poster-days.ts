import { POSTERS_PER_DAY_MAX } from "./poster-ids";

/** The first and the last day a poster runs, both included. */
export interface PosterDays {
  startsOn: string;
  endsOn: string;
}

export type PosterStatus = "running" | "upcoming" | "over";

/** Where a poster stands on a day. */
export function posterStatus(days: PosterDays, today: string): PosterStatus {
  if (today < days.startsOn) return "upcoming";
  if (today > days.endsOn) return "over";
  return "running";
}

function runsOn(days: PosterDays, day: string): boolean {
  return posterStatus(days, day) === "running";
}

/**
 * The first day of `asked` on which the most posters run already, or null
 * when there is room on every day. The number running grows only on the
 * first day of a poster, so only those days and the first day asked for
 * need a look.
 */
export function firstFullDay(
  asked: PosterDays,
  others: readonly PosterDays[],
): string | null {
  const starts = others.map((other) => other.startsOn);
  const days = [asked.startsOn, ...starts]
    .filter((day) => runsOn(asked, day))
    .sort();
  for (const day of days) {
    const running = others.filter((other) => runsOn(other, day));
    if (running.length >= POSTERS_PER_DAY_MAX) return day;
  }
  return null;
}
