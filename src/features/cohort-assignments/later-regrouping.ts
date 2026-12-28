import { and, eq, gt, inArray, max, ne } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  cohortAssignmentGroups,
  cohortAssignmentOldGroups,
  cohortAssignments,
} from "@/db/schema";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import { isAssignmentOf } from "./assignment-writes";
import { roundTitle } from "./fix-words";
import { readRegroupRounds, unfinishedRound } from "./regroup-rounds";

/**
 * What a cancel is told when one of these groups was formed anew by a
 * regrouping that is in force: its students are in other groups now, so
 * that one is cancelled first. Null when there is none.
 */
export async function regroupedLater(
  tx: Database,
  groupIds: string[],
): Promise<Extract<Parsed<null>, { ok: false }> | null> {
  const [found] = await tx
    .select({ round: max(cohortAssignments.round) })
    .from(cohortAssignmentOldGroups)
    .innerJoin(
      cohortAssignments,
      eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
    )
    .where(
      and(
        inArray(cohortAssignmentOldGroups.groupId, groupIds),
        eq(cohortAssignments.status, "fixed"),
      ),
    );
  if (!found?.round) return null;
  return {
    ok: false,
    error: `Kelompoknya sudah dirombak lagi. Batalkan dulu ${roundTitle(found.round)}, lalu batalkan yang ini.`,
  };
}

/**
 * What the cancel of a regrouping is told while another one is not fixed
 * yet: the cancelled one becomes a draft again, and a Tahapan never has
 * two to go on with. Its groups can even be ticked in the other. Null
 * when there is none.
 */
export async function otherUnfinished(
  tx: Database,
  key: AssignmentKey,
): Promise<Extract<Parsed<null>, { ok: false }> | null> {
  const other = unfinishedRound(await readRegroupRounds(tx, key));
  if (other === null) return null;
  return {
    ok: false,
    error: `${roundTitle(other.round)} belum ditetapkan. Buka perombakan itu, hapus semua centang kelompoknya di langkah 1 lalu simpan, dan setelah itu batalkan yang ini.`,
  };
}

/**
 * Whether a regrouping of the period that is not fixed yet ticks groups of
 * the penetapan a key names. Cancelling the penetapan ends them and takes
 * their members out of that draft.
 */
export async function hasUnfinishedRegrouping(
  db: Database,
  key: AssignmentKey,
): Promise<boolean> {
  const groupsOfPenetapan = db
    .select({ id: cohortAssignmentGroups.mentorGroupId })
    .from(cohortAssignmentGroups)
    .innerJoin(
      cohortAssignments,
      eq(cohortAssignments.id, cohortAssignmentGroups.assignmentId),
    )
    .where(isAssignmentOf(key));
  const [found] = await db
    .select({ round: cohortAssignments.round })
    .from(cohortAssignmentOldGroups)
    .innerJoin(
      cohortAssignments,
      eq(cohortAssignments.id, cohortAssignmentOldGroups.assignmentId),
    )
    .where(
      and(
        inArray(cohortAssignmentOldGroups.groupId, groupsOfPenetapan),
        eq(cohortAssignments.periodId, key.periodId),
        gt(cohortAssignments.round, 0),
        ne(cohortAssignments.status, "fixed"),
      ),
    )
    .limit(1);
  return found !== undefined;
}
