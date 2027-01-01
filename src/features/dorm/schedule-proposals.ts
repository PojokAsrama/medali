import type { SQL } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { brokeUniqueRule } from "@/db/unique-violation";
import type { Parsed } from "@/parsed";
import {
  addViolations,
  answerOf,
  keptUnder,
  lockAbsences,
  lockListKey,
  type NewViolation,
  type SavedViolations,
  type StoredViolation,
} from "./violation-batch";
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

/** Where proposals come from: the floor attendance or the cleaning. */
export interface ProposalOrigin {
  /** The rule of the database that keeps one violation for each of them. */
  onePerRule: string;
  /** Those of the ticks that are proposals at a moment, held until the transaction ends. */
  readPicked: (
    tx: Database,
    visible: SQL,
    picks: ProposalPick[],
    now: Date,
  ) => Promise<ViolationProposal[]>;
  /** How a violation keeps which count or duty proposed it. */
  linkTo: (
    id: string,
  ) => Pick<NewViolation, "attendanceCountId" | "cleaningDutyId">;
  linkOf: (row: StoredViolation) => string | null;
}

/** "Jadwalkan" as sent, with the key its form made and the moment it came. */
export interface ScheduleRequest {
  key: string;
  sent: SentSchedule;
  now: Date;
}

/**
 * Whether the rows kept under a key are what this form scheduled before:
 * by the same account, the same ticks and the same Jenis hukuman.
 */
function isSameSchedule(
  kept: StoredViolation[],
  actorId: string,
  input: ScheduleInput,
  origin: ProposalOrigin,
): boolean {
  const sent = new Set(input.picks.map(proposalKey));
  if (kept.length !== sent.size) return false;
  return kept.every(
    (row) =>
      row.enteredBy === actorId &&
      row.punishment === input.punishment &&
      row.otherPunishment === input.otherPunishment &&
      sent.has(`${origin.linkOf(row)}/${row.studentId}`),
  );
}

async function schedule(
  tx: Database,
  actor: AccountForAccess,
  { key, now }: ScheduleRequest,
  input: ScheduleInput,
  origin: ProposalOrigin,
): Promise<Parsed<SavedViolations>> {
  // A second press waits here for the first to end, then adds nothing.
  await lockListKey(tx, key);
  const kept = await keptUnder(tx, key);
  if (kept.length > 0) {
    return isSameSchedule(kept, actor.id, input, origin)
      ? answerOf(kept)
      : LIST_ALREADY_SENT;
  }
  const visible = visibleTo(
    rowLimitForAction(actor, "schedule_dorm_violation_proposals"),
  );
  await lockAbsences(tx);
  const { picks, punishment, otherPunishment } = input;
  const proposals = await origin.readPicked(tx, visible, picks, now);
  if (proposals.length !== picks.length) return PROPOSALS_CHANGED;
  const announcedAt = proposalsAnnouncedAt(now);
  const values = proposals.map((proposal) => ({
    ...origin.linkTo(proposal.countId),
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
 * Makes a violation of each ticked proposal, with the type and the points
 * the list shows at this moment, read again here and never taken from the
 * form, announced at the next 19.45. Refused, with nothing kept, for a
 * role without the right, for the account's own, and when any tick is no
 * proposal now. Ticks sent twice under one key are kept once, and the
 * second press is answered as the first.
 */
export async function scheduleProposals(
  db: Database,
  actor: AccountForAccess,
  request: ScheduleRequest,
  origin: ProposalOrigin,
): Promise<Parsed<SavedViolations>> {
  if (!may(actor.roles, "schedule_dorm_violation_proposals")) {
    return NOT_ALLOWED_TO_SCHEDULE;
  }
  const parsed = parseSchedule(request.sent, actor.studentId);
  if (!parsed.ok) return parsed;
  if (!isUuid(request.key)) return LIST_ALREADY_SENT;
  try {
    return await db.transaction((tx) =>
      schedule(tx, actor, request, parsed.value, origin),
    );
  } catch (error) {
    // Another account scheduled the same one at the same moment.
    if (!brokeUniqueRule(error, origin.onePerRule)) throw error;
    return PROPOSALS_CHANGED;
  }
}
