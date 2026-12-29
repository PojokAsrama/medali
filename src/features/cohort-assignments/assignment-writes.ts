import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentChanges, cohortAssignments } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { AssignmentKey } from "./assignment-key";
import type { ChangeAction } from "./assignment-steps";

export type AssignmentRow = typeof cohortAssignments.$inferSelect;

/** The penetapan, or the regrouping, a key names. */
export function isAssignmentOf(key: AssignmentKey) {
  return and(
    eq(cohortAssignments.stage, key.stage),
    eq(cohortAssignments.periodId, key.periodId),
    eq(cohortAssignments.round, key.round),
  );
}

/**
 * Reads the penetapan of a Tahapan in an academic period and holds it
 * until the transaction ends. Every change to a penetapan starts here,
 * so two of them for one Tahapan never run at the same moment: the
 * second waits, and then sees the version the first one saved.
 */
export async function lockAssignment(
  tx: Database,
  key: AssignmentKey,
): Promise<AssignmentRow | null> {
  const [assignment] = await tx
    .select()
    .from(cohortAssignments)
    .where(isAssignmentOf(key))
    .for("update");
  return assignment ?? null;
}

/** Adds to "Riwayat proses" who did what, at the moment it is written. */
export async function addLogLine(
  tx: Database,
  assignmentId: string,
  changedBy: string,
  action: ChangeAction,
): Promise<void> {
  await tx.insert(cohortAssignmentChanges).values({
    assignmentId,
    changedBy,
    changedAt: WRITTEN_NOW,
    action,
  });
}
