import { and, asc, inArray, type SQL } from "drizzle-orm";
import type { AccountForAccess } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormCleaningDuties, students } from "@/db/schema";
import type { Parsed } from "@/parsed";
import {
  readCleaningProposalsOf,
  readCleaningTypes,
} from "./cleaning-proposals";
import { offeredTypes } from "./offered-types";
import { type ProposalOrigin, scheduleProposals } from "./schedule-proposals";
import type { SavedViolations } from "./violation-batch";
import type { ViolationProposal } from "./violation-proposal";
import {
  type ProposalPick,
  proposalKey,
  type SentSchedule,
} from "./violation-proposal-input";

/**
 * Holds the duties of the ticks until the transaction ends, in the order
 * of their keys, so one removed at the same moment waits.
 */
async function lockDuties(tx: Database, dutyIds: string[]): Promise<void> {
  await tx
    .select({ id: dormCleaningDuties.id })
    .from(dormCleaningDuties)
    .where(inArray(dormCleaningDuties.id, dutyIds))
    .orderBy(asc(dormCleaningDuties.id))
    .for("share");
}

/** Those of the ticks that are proposals at `now`, by the rule of the list. */
async function readPicked(
  tx: Database,
  visible: SQL,
  picks: ProposalPick[],
  now: Date,
): Promise<ViolationProposal[]> {
  await lockDuties(tx, [...new Set(picks.map((pick) => pick.countId))]);
  const { typeIds } = await readCleaningTypes(tx);
  // Held, so a type changed at the same moment waits, or is read after it.
  await offeredTypes(tx, typeIds);
  const studentIds = [...new Set(picks.map((pick) => pick.studentId))];
  const which = and(visible, inArray(students.id, studentIds));
  const proposals = await readCleaningProposalsOf(tx, which, now);
  const sent = new Set(picks.map(proposalKey));
  return proposals.filter((proposal) => sent.has(proposalKey(proposal)));
}

const FROM_CLEANING: ProposalOrigin = {
  onePerRule: "dorm_violations_one_per_cleaning_duty",
  readPicked,
  linkTo: (cleaningDutyId) => ({ cleaningDutyId }),
  linkOf: (row) => row.cleaningDutyId,
};

/**
 * "Jadwalkan" of "Usulan pembersihan": as `scheduleViolationProposals`
 * does for the floor attendance, with the same rights and refusals, for
 * what a room missed of its cleaning.
 */
export function scheduleCleaningProposals(
  db: Database,
  actor: AccountForAccess,
  key: string,
  sent: SentSchedule,
  now: Date = new Date(),
): Promise<Parsed<SavedViolations>> {
  return scheduleProposals(db, actor, { key, sent, now }, FROM_CLEANING);
}
