import { and, asc, eq, gt, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentOldGroups,
  cohortAssignments,
  mentorGroups,
} from "@/db/schema";
import { NOT_ENDED } from "@/mentoring/group-in-force";
import type { AssignmentKey } from "./assignment-key";
import type { AssignmentStatus } from "./assignment-steps";

/** A regrouping of a Tahapan in a period, by its round from 1. */
export interface RegroupRound {
  round: number;
  status: AssignmentStatus;
  /**
   * Whether it is not fixed and ticks no group in force, so there is
   * nothing to go on with until groups are ticked again.
   */
  isSetAside: boolean;
}

const TICKS_A_GROUP = sql`exists (
  select 1 from ${cohortAssignmentOldGroups}
  inner join ${mentorGroups}
    on ${mentorGroups.id} = ${cohortAssignmentOldGroups.groupId}
  where ${cohortAssignmentOldGroups.assignmentId} = ${cohortAssignments.id}
    and ${NOT_ENDED}
)`;

const IS_SET_ASIDE = sql<boolean>`(${cohortAssignments.status} <> 'fixed' and not ${TICKS_A_GROUP})`;

/** The regrouping still to be fixed, if any. A Tahapan has one at most. */
export function unfinishedRound(
  rounds: readonly RegroupRound[],
): RegroupRound | null {
  const open = rounds.find((one) => one.status !== "fixed" && !one.isSetAside);
  return open ?? null;
}

/**
 * The round "Rombak kelompok" opens: the regrouping still to be fixed, or
 * else one that was set aside, or else a new one after the last.
 */
export function roundToPrepare(rounds: readonly RegroupRound[]): number {
  const next = unfinishedRound(rounds) ?? rounds.find((one) => one.isSetAside);
  if (next) return next.round;
  return Math.max(0, ...rounds.map((one) => one.round)) + 1;
}

/** The regroupings the tab lists: all but those set aside. */
export function shownRounds(rounds: readonly RegroupRound[]): RegroupRound[] {
  return rounds.filter((one) => !one.isSetAside);
}

/**
 * The round the tab shows: the one the address asks for when it is a
 * regrouping of the Tahapan, or the one that may be prepared, for an
 * account that prepares. Null for any other, which shows the penetapan,
 * also for one that was set aside.
 */
export function roundToShow(
  rounds: readonly RegroupRound[],
  asked: number | null,
  mayPrepare: boolean,
): number | null {
  const isThere = shownRounds(rounds).some((one) => one.round === asked);
  if (isThere) return asked;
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
      isSetAside: IS_SET_ASIDE,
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

/** Whether a draft may be worked on: a regrouping only while it ticks groups. */
export async function hasGroupsToRegroup(
  db: Database,
  key: AssignmentKey,
): Promise<boolean> {
  if (key.round === 0) return true;
  const rounds = await readRegroupRounds(db, key);
  return shownRounds(rounds).some((one) => one.round === key.round);
}
