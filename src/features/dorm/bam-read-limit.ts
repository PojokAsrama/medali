const MINUTE_MS = 60 * 1000;

/**
 * Lets through at most a number of calls within a minute, counted from
 * the first of them; the rest wait until that minute is over. It counts
 * in the memory of the app, which runs as one copy where real data lives.
 */
export function limitPerMinute(most: number): (now: Date) => boolean {
  let startedAt = Number.NEGATIVE_INFINITY;
  let count = 0;
  return (now) => {
    if (now.getTime() - startedAt >= MINUTE_MS) {
      startedAt = now.getTime();
      count = 0;
    }
    count += 1;
    return count <= most;
  };
}
