const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many days `to` is after `from`, both written as year-month-day;
 * below 0 when it is before.
 */
export function daysBetween(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / DAY_MS);
}
