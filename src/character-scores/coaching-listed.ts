import { or, type SQL, sql } from "drizzle-orm";
import {
  type CoachingLevel,
  INTENSIVE_BELOW_RERATA,
  LISTED_BELOW_RERATA,
  LISTED_BELOW_SCORE,
} from "./coaching-need";
import type { latestAssessments } from "./latest-assessments";
import { lowestTotal } from "./predicate-sql";

type Latest = ReturnType<typeof latestAssessments>;

/**
 * A total below 389.97 is exactly a Rerata below 65 as shown, to two
 * decimals: 389.96 gives 64.99 and 389.97 gives 65.00.
 */
const LISTED_BELOW_TOTAL = lowestTotal(LISTED_BELOW_RERATA);

/** The same for 60: 359.96 gives 59.99 and 359.97 gives 60.00. */
const INTENSIVE_BELOW_TOTAL = lowestTotal(INTENSIVE_BELOW_RERATA);

/**
 * The students whose latest assessment lists them for coaching, as the
 * database asks it, so a long list is counted and paged there. The same
 * rule as `coachingNeedOf`, which the checks confirm.
 */
export function listedForCoaching(latest: Latest): SQL | undefined {
  const lowest = sql`least(${latest.scoreM}, ${latest.scoreE}, ${latest.scoreD}, ${latest.scoreA}, ${latest.scoreL}, ${latest.scoreI})`;
  return or(
    sql`${latest.total} < ${LISTED_BELOW_TOTAL}::numeric`,
    sql`${lowest} < ${LISTED_BELOW_SCORE}`,
  );
}

/**
 * The level of a student `listedForCoaching` lets through, as the
 * database asks it, so a list is filtered and counted by level there.
 * The same rule as `coachingNeedOf`, which the checks confirm.
 */
export function coachingLevelSql(latest: Latest): SQL<CoachingLevel> {
  return sql<CoachingLevel>`case
    when ${latest.total} < ${INTENSIVE_BELOW_TOTAL}::numeric then 'intensive'
    when ${latest.total} < ${LISTED_BELOW_TOTAL}::numeric then 'moderate'
    else 'light'
  end`;
}
