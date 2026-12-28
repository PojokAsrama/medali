import { and, eq, inArray, type SQL } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormViolationChanges, dormViolations, students } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import {
  ALREADY_CLEARED,
  CLEAR_NOT_ALLOWED,
  CLEARED_NOT_FOUND,
  CLEARING_ALREADY_UNDONE,
  ONLY_FROM_FILE,
  REDUCED_NOT_CLEARED,
} from "./clearing-messages";
import { type ClearingStanding, clearingStanding } from "./clearing-rules";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import { keptRemovalReason, removalReasonFault } from "./removal-rules";
import { FROM_FILE } from "./violation-conditions";

/** A clearing as the form sends it: nothing in it is trusted. */
export interface SentClearing {
  violationId: unknown;
  reason: unknown;
}

const REFUSALS: Record<
  Exclude<ClearingStanding, "clearable">,
  Parsed<never>
> = {
  cleared: ALREADY_CLEARED,
  reduced: REDUCED_NOT_CLEARED,
  not_from_file: ONLY_FROM_FILE,
  not_announced: CLEARED_NOT_FOUND,
};

/** What a violation is to its clearing, and its resident. */
export const CLEARING_FIELDS = {
  id: dormViolations.id,
  studentId: dormViolations.studentId,
  day: dormViolations.day,
  fromFile: FROM_FILE,
  punishment: dormViolations.punishment,
  announcedAt: dormViolations.announcedAt,
  cancelledAt: dormViolations.cancelledAt,
  reducedAt: dormViolations.reducedAt,
  removedAt: dormViolations.removedAt,
  clearedAt: dormViolations.clearedAt,
};

/** The rows an account may clear and undo a clearing of. */
function clearableRows(actor: AccountForAccess): SQL {
  return visibleTo(rowLimitForAction(actor, "clear_dorm_violations"));
}

/**
 * The violation, held until the transaction ends, so of two presses at
 * the same moment the second waits for the first, then finds it done; a
 * reduction or a removal at the same moment waits the same way.
 */
async function lockViolation(
  tx: Database,
  actor: AccountForAccess,
  id: string,
) {
  const [found] = await tx
    .select({
      ...CLEARING_FIELDS,
      clearingReason: dormViolations.clearingReason,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(and(eq(dormViolations.id, id), clearableRows(actor)))
    .for("update", { of: dormViolations });
  return found ?? null;
}

/** Marks violations cleared, each with its reason and a line in the log. They are held already. */
export async function markCleared(
  tx: Database,
  actorId: string,
  ids: string[],
  reason: string,
  now: Date,
): Promise<void> {
  await tx
    .update(dormViolations)
    .set({ clearedBy: actorId, clearedAt: now, clearingReason: reason })
    .where(inArray(dormViolations.id, ids));
  await tx.insert(dormViolationChanges).values(
    ids.map((violationId) => ({
      violationId,
      changedBy: actorId,
      changedAt: WRITTEN_NOW,
      action: "cleared" as const,
      clearingReason: reason,
    })),
  );
}

async function clear(
  tx: Database,
  actor: AccountForAccess,
  id: string,
  reason: string,
  now: Date,
): Promise<Parsed<string>> {
  const found = await lockViolation(tx, actor, id);
  if (found === null) return CLEARED_NOT_FOUND;
  if (isOwnRecord(actor.studentId, found.studentId)) return OWN_RECORD;
  const standing = clearingStanding(found, now);
  if (standing !== "clearable") return REFUSALS[standing];
  await markCleared(tx, actor.id, [found.id], reason, now);
  return { ok: true, value: found.day };
}

/**
 * "Putihkan (advokasi diterima)": an announced violation from a violation
 * file, whose appeal BAM accepted, no longer counts and leaves the
 * announcement. It is marked with Alasan, who and when, never erased, and
 * the log gets a line. Its id_bam stays taken, so an old file does not
 * bring it back. Only Pengelola Asrama, BAM - KI and BAM - Kabid Sisfo,
 * never for the account's own violation; anyone else is refused before
 * anything is read. An SP issued already stays. What was sent comes from
 * outside and is not trusted; `now` is the moment on the server's clock.
 * Gives back the day of the violation.
 */
export async function clearViolation(
  db: Database,
  actor: AccountForAccess,
  sent: SentClearing,
  now: Date,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "clear_dorm_violations")) return CLEAR_NOT_ALLOWED;
  const { violationId } = sent;
  if (typeof violationId !== "string" || !isUuid(violationId)) {
    return CLEARED_NOT_FOUND;
  }
  const text = typeof sent.reason === "string" ? sent.reason : "";
  const fault = removalReasonFault(text);
  if (fault !== null) return { ok: false, error: fault };
  const reason = keptRemovalReason(text);
  return db.transaction((tx) => clear(tx, actor, violationId, reason, now));
}

async function undo(
  tx: Database,
  actor: AccountForAccess,
  id: string,
): Promise<Parsed<null>> {
  const found = await lockViolation(tx, actor, id);
  if (found === null) return CLEARED_NOT_FOUND;
  if (isOwnRecord(actor.studentId, found.studentId)) return OWN_RECORD;
  if (found.clearedAt === null) return CLEARING_ALREADY_UNDONE;
  await tx
    .update(dormViolations)
    .set({ clearedBy: null, clearedAt: null, clearingReason: "" })
    .where(eq(dormViolations.id, found.id));
  await tx.insert(dormViolationChanges).values({
    violationId: found.id,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
    action: "clearing_undone",
    clearingReason: found.clearingReason,
  });
  return { ok: true, value: null };
}

/**
 * "Batalkan" on a row of "Riwayat pemutihan": the violation counts again
 * and is back in the announcement. The mark is taken away, and the log
 * gets a line that keeps the reason undone. The same three roles, never
 * for their own violation; anyone else is refused before anything is
 * read.
 */
export async function undoClearing(
  db: Database,
  actor: AccountForAccess,
  id: unknown,
): Promise<Parsed<null>> {
  if (!may(actor.roles, "clear_dorm_violations")) return CLEAR_NOT_ALLOWED;
  if (typeof id !== "string" || !isUuid(id)) return CLEARED_NOT_FOUND;
  return db.transaction((tx) => undo(tx, actor, id));
}

/**
 * Of some violations, the keys of those the account may clear at `now`,
 * by the server's clock, so "Putihkan (advokasi diterima)" shows on them
 * only. None for an account without the right, and never one of the
 * account's own student.
 */
export async function readClearableIds(
  db: Database,
  actor: AccountForAccess,
  ids: string[],
  now: Date,
): Promise<string[]> {
  if (!may(actor.roles, "clear_dorm_violations")) return [];
  if (ids.length === 0) return [];
  const rows = await db
    .select(CLEARING_FIELDS)
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(and(inArray(dormViolations.id, ids), clearableRows(actor)));
  return rows
    .filter((row) => !isOwnRecord(actor.studentId, row.studentId))
    .filter((row) => clearingStanding(row, now) === "clearable")
    .map((row) => row.id);
}
