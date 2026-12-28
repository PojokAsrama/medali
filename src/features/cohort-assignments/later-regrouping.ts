import { and, eq, inArray, max } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentOldGroups, cohortAssignments } from "@/db/schema";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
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
