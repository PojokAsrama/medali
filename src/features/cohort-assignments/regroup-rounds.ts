import { and, asc, eq, gt } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignments } from "@/db/schema";
import type { AssignmentKey } from "./assignment-key";
import type { AssignmentStatus } from "./assignment-steps";

/** A regrouping of a Tahapan in a period, by its round from 1. */
export interface RegroupRound {
  round: number;
  status: AssignmentStatus;
}

/**
 * The round "Rombak kelompok" opens: the regrouping that is not fixed
 * yet, or else a new one after the last. A Tahapan has one regrouping at
 * most that is not fixed.
 */
export function roundToPrepare(rounds: readonly RegroupRound[]): number {
  const unfinished = rounds.find((one) => one.status !== "fixed");
  if (unfinished) return unfinished.round;
  return Math.max(0, ...rounds.map((one) => one.round)) + 1;
}

/**
 * The round the tab shows: the one the address asks for when it is a
 * regrouping of the Tahapan, or the one that may be prepared, for an
 * account that prepares. Null for any other, which shows the penetapan.
 */
export function roundToShow(
  rounds: readonly RegroupRound[],
  asked: number | null,
  mayPrepare: boolean,
): number | null {
  if (rounds.some((one) => one.round === asked)) return asked;
  return mayPrepare && asked === roundToPrepare(rounds) ? asked : null;
}

/** The regroupings of a Tahapan in an academic period, the first one first. */
export function readRegroupRounds(
  db: Database,
  { stage, periodId }: Pick<AssignmentKey, "stage" | "periodId">,
): Promise<RegroupRound[]> {
  return db
    .select({
      round: cohortAssignments.round,
      status: cohortAssignments.status,
    })
    .from(cohortAssignments)
    .where(
      and(
        eq(cohortAssignments.stage, stage),
        eq(cohortAssignments.periodId, periodId),
        gt(cohortAssignments.round, 0),
      ),
    )
    .orderBy(asc(cohortAssignments.round));
}
