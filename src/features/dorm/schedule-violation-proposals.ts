import { and, asc, eq, inArray, or, type SQL } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormAttendanceCounts, dormAttendanceMarks } from "@/db/schema";
import { brokeUniqueRule } from "@/db/unique-violation";
import type { Parsed } from "@/parsed";
import { offeredTypes } from "./offered-types";
import { readProposingCounts } from "./proposing-counts";
import {
  addViolations,
  answerOf,
  keptUnder,
  lockAbsences,
  lockListKey,
  type SavedViolations,
  type StoredViolation,
} from "./violation-batch";
import { VIOLATIONS_PER_SAVE_MAX } from "./violation-ids";
import {
  LIST_ALREADY_SENT,
  NOT_ALLOWED_TO_SCHEDULE,
  PROPOSALS_CHANGED,
} from "./violation-messages";
import {
  proposalsAnnouncedAt,
  type ViolationProposal,
} from "./violation-proposal";
import {
  type ProposalPick,
  parseSchedule,
  proposalKey,
  type ScheduleInput,
  type SentSchedule,
} from "./violation-proposal-input";
import { readProposalsOf } from "./violation-proposals";

/** The rule of the database that keeps one violation for each mark. */
const ONE_PER_MARK = "dorm_violations_one_per_attendance";

/**
 * Whether the rows kept under a key are what this form scheduled before:
 * by the same account, the same ticks and the same Jenis hukuman.
 */
function isSameSchedule(
  kept: StoredViolation[],
  actorId: string,
  input: ScheduleInput,
): boolean {
  const sent = new Set(input.picks.map(proposalKey));
  if (kept.length !== sent.size) return false;
  return kept.every(
    (row) =>
      row.enteredBy === actorId &&
      row.punishment === input.punishment &&
      row.otherPunishment === input.otherPunishment &&
      sent.has(`${row.attendanceCountId}/${row.studentId}`),
  );
}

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

async function schedule(
  tx: Database,
  actor: AccountForAccess,
  key: string,
  { picks, punishment, otherPunishment }: ScheduleInput,
  now: Date,
): Promise<Parsed<SavedViolations>> {
  // A second press waits here for the first to end, then adds nothing.
  await lockListKey(tx, key);
  const kept = await keptUnder(tx, key);
  if (kept.length > 0) {
    const input = { picks, punishment, otherPunishment };
    return isSameSchedule(kept, actor.id, input)
      ? answerOf(kept)
      : LIST_ALREADY_SENT;
  }
  const visible = visibleTo(
    rowLimitForAction(actor, "schedule_dorm_violation_proposals"),
  );
  await lockAbsences(tx);
  const proposals = await readPicked(tx, visible, picks, now);
  if (proposals.length !== picks.length) return PROPOSALS_CHANGED;
  const announcedAt = proposalsAnnouncedAt(now);
  const values = proposals.map((proposal) => ({
    attendanceCountId: proposal.countId,
    studentId: proposal.studentId,
    dorm: proposal.dorm,
    day: proposal.day,
    typeId: proposal.typeId,
    reason: proposal.typeName,
    points: proposal.points,
    punishment,
    otherPunishment,
    batchId: key,
    announcedAt,
    enteredBy: actor.id,
    enteredAt: now,
  }));
  await addViolations(tx, actor.id, values);
  return answerOf(values);
}

/**
 * "Jadwalkan" of "Usulan otomatis": makes a violation of each ticked
 * mark, with the type and the points the list shows at this moment, read
 * again here and never taken from the form, announced at the next 19.45.
 * Refused, with nothing kept, for a role without the right, for the
 * account's own mark, and when any tick is not a proposal now: the mark
 * is neither Telat nor Tidak hadir, changed since, is scheduled already,
 * or its type was switched off. `key` is the key its form made: ticks
 * sent twice are kept once, and the second press is answered as the
 * first.
 */
export async function scheduleViolationProposals(
  db: Database,
  actor: AccountForAccess,
  key: string,
  sent: SentSchedule,
  now: Date = new Date(),
): Promise<Parsed<SavedViolations>> {
  if (!may(actor.roles, "schedule_dorm_violation_proposals")) {
    return NOT_ALLOWED_TO_SCHEDULE;
  }
  const parsed = parseSchedule(sent, actor.studentId);
  if (!parsed.ok) return parsed;
  if (!isUuid(key)) return LIST_ALREADY_SENT;
  try {
    return await db.transaction((tx) =>
      schedule(tx, actor, key, parsed.value, now),
    );
  } catch (error) {
    // Another account scheduled the same mark at the same moment.
    if (!brokeUniqueRule(error, ONE_PER_MARK)) throw error;
    return PROPOSALS_CHANGED;
  }
}
