import { and, asc, eq, inArray, or, type SQL } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormAttendanceCounts, dormAttendanceMarks } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { offeredTypes } from "./offered-types";
import { readProposingCounts } from "./proposing-counts";
import { type ProposalOrigin, scheduleProposals } from "./schedule-proposals";
import type { SavedViolations } from "./violation-batch";
import { VIOLATIONS_PER_SAVE_MAX } from "./violation-ids";
import type { ViolationProposal } from "./violation-proposal";
import type { ProposalPick, SentSchedule } from "./violation-proposal-input";
import { readProposalsOf } from "./violation-proposals";

/**
 * Holds the counts of the ticks until the transaction ends, so a floor
 * changed at the same moment waits, or is read as it is after. Always in
 * the order of their keys, so two presses never wait for each other.
 */
async function lockCounts(tx: Database, countIds: string[]): Promise<void> {
  await tx
    .select({ id: dormAttendanceCounts.id })
    .from(dormAttendanceCounts)
    .where(inArray(dormAttendanceCounts.id, countIds))
    .orderBy(asc(dormAttendanceCounts.id))
    .for("share");
}

function isOneOf(picks: ProposalPick[]): SQL | undefined {
  return or(
    ...picks.map(({ countId, studentId }) =>
      and(
        eq(dormAttendanceMarks.countId, countId),
        eq(dormAttendanceMarks.studentId, studentId),
      ),
    ),
  );
}

/** Those of the ticks that are proposals at `now`, by the rule of the list. */
async function readPicked(
  tx: Database,
  visible: SQL,
  picks: ProposalPick[],
  now: Date,
): Promise<ViolationProposal[]> {
  const countIds = [...new Set(picks.map((pick) => pick.countId))];
  await lockCounts(tx, countIds);
  const counts = await readProposingCounts(tx, now, countIds);
  const typeIds = counts
    .flatMap(({ typeIds: { late, absent } }) => [late, absent])
    .filter((id) => id !== null);
  const typesOn = await offeredTypes(tx, [...new Set(typeIds)]);
  const which = and(visible, isOneOf(picks));
  const source = { counts, typesOn, which, now };
  const read = await readProposalsOf(tx, source, 1, VIOLATIONS_PER_SAVE_MAX);
  return read.rows;
}

const FROM_ATTENDANCE: ProposalOrigin = {
  onePerRule: "dorm_violations_one_per_attendance",
  readPicked,
  linkTo: (attendanceCountId) => ({ attendanceCountId }),
  linkOf: (row) => row.attendanceCountId,
};

/**
 * "Jadwalkan" of "Usulan otomatis": makes a violation of each ticked
 * mark, as `scheduleProposals` does. A tick is no proposal when the mark
 * is neither Telat nor Tidak hadir, changed since, is scheduled already,
 * or its type was switched off.
 */
export function scheduleViolationProposals(
  db: Database,
  actor: AccountForAccess,
  key: string,
  sent: SentSchedule,
  now: Date = new Date(),
): Promise<Parsed<SavedViolations>> {
  return scheduleProposals(db, actor, { key, sent, now }, FROM_ATTENDANCE);
}
