import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormLeaves,
  dormReturnReports,
  dormViolationChanges,
  dormViolations,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { DormId } from "@/dorms/dorms";
import {
  type Decider,
  type Decision,
  decideWaiting,
  parsedDecision,
} from "./decide-return";
import type { Decided } from "./leave-messages";
import {
  CHECK_NOT_ALLOWED,
  type DecidedStatus,
  NO_CHECK_DECISION,
  NOT_A_RESIDENT_ON_REPORT_DAY,
  REPORT_NOT_FOUND,
} from "./return-messages";
import { BAM_CLARIFICATION, returnRejectedReason } from "./violation-ids";
import { readResidentDorms } from "./violation-residents";

/** What "Setujui" and "Tolak" of BAM - KI make a report. */
const CHECK_DECISIONS: Record<string, DecidedStatus> = {
  approve: "verified",
  reject: "rejected",
};

/** Whose report it is, the day it was sent on, and the dorm they lived in then. */
interface Reporter {
  studentId: string;
  day: string;
  dorm: DormId | null;
}

async function reporterOf(
  db: Database,
  reportId: string,
): Promise<Reporter | undefined> {
  const [found] = await db
    .select({
      studentId: dormLeaves.studentId,
      sentAt: dormReturnReports.sentAt,
    })
    .from(dormReturnReports)
    .innerJoin(dormLeaves, eq(dormLeaves.id, dormReturnReports.leaveId))
    .where(eq(dormReturnReports.id, reportId));
  if (!found) return undefined;
  const day = campusDay(found.sentAt);
  const dorms = await readResidentDorms(db, [found.studentId], day);
  const dorm = dorms.get(found.studentId) ?? null;
  return { studentId: found.studentId, day, dorm };
}

/**
 * The violation "Tolak" of BAM - KI adds: Klarifikasi ke BAM, announced
 * at `now`, on the day of the report, with the note as its reason and
 * its line in the log.
 */
async function addClarification(
  tx: Database,
  actor: Decider,
  reporter: Reporter & { dorm: DormId },
  note: string,
  now: Date,
): Promise<void> {
  const [added] = await tx
    .insert(dormViolations)
    .values({
      batchId: crypto.randomUUID(),
      studentId: reporter.studentId,
      dorm: reporter.dorm,
      day: reporter.day,
      reason: returnRejectedReason(note),
      punishment: BAM_CLARIFICATION,
      announcedAt: now,
      enteredBy: actor.id,
      enteredAt: now,
    })
    .returning({ id: dormViolations.id });
  if (!added) throw new Error("The violation of the rejection was not kept.");
  await tx.insert(dormViolationChanges).values({
    violationId: added.id,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
    action: "entered",
  });
}

/** "Tolak" of BAM - KI: the rejection and its violation, kept together or not at all. */
async function reject(
  tx: Database,
  actor: Decider,
  reportId: string,
  decision: Decision,
  now: Date,
): Promise<Decided<DecidedStatus>> {
  const reporter = await reporterOf(tx, reportId);
  if (reporter === undefined) return REPORT_NOT_FOUND;
  const { dorm } = reporter;
  if (dorm === null) return NOT_A_RESIDENT_ON_REPORT_DAY;
  const decided = await decideWaiting(tx, actor, reportId, decision);
  if (!decided.ok) return decided;
  await addClarification(tx, actor, { ...reporter, dorm }, decision.note, now);
  return decided;
}

/**
 * "Setujui" and "Tolak" of BAM - KI on a report that waits for BAM:
 * "Setujui" moves it on to Pengelola Asrama, as "Verifikasi" of BAM -
 * BPHK does. "Tolak" rejects it with a note, which the resident sees
 * before sending a new photo, and puts the resident on Pengumuman
 * pelanggaran at `now`, by the server's clock, with Klarifikasi ke BAM.
 * Refused for a role that may not check, BAM - BPHK among them, for the
 * account's own report, and for a report that no longer waits, with no
 * violation added.
 */
export async function checkReturn(
  db: Database,
  actor: Decider,
  reportId: string,
  decision: string,
  note: string,
  now: Date,
): Promise<Decided<DecidedStatus>> {
  if (!may(actor.roles, "check_dorm_return")) return CHECK_NOT_ALLOWED;
  if (!isUuid(reportId)) return REPORT_NOT_FOUND;
  const sent = parsedDecision(
    CHECK_DECISIONS,
    decision,
    note,
    NO_CHECK_DECISION,
  );
  if (!sent.ok) return sent;
  const chosen = sent.value;
  if (chosen.status !== "rejected") {
    return decideWaiting(db, actor, reportId, chosen);
  }
  return db.transaction((tx) => reject(tx, actor, reportId, chosen, now));
}
