import { and, eq, isNull, type SQL } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormFollowUpMarks,
  dormViolationChanges,
  dormViolations,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import { FOLLOW_UP_OF_VIOLATION } from "./violation-announcement";

export const CLOSE_NOT_ALLOWED = {
  ok: false,
  error:
    "Anda tidak berhak menandai tindak lanjut sudah dilaksanakan. Ini dilakukan oleh BAM - KI, BAM - Kabid Sisfo, dan Pengelola Asrama.",
} as const;

export const MARK_NOT_FOUND = {
  ok: false,
  error: "Tanda tidak ditemukan. Muat ulang halaman, lalu coba lagi.",
} as const;

export const ALREADY_CLOSED = {
  ok: false,
  error: "Tindak lanjut ini sudah ditandai sudah dilaksanakan.",
} as const;

/**
 * The mark of a violation in force, held until the transaction ends, so
 * of two closings at the same moment the second finds it closed.
 */
async function lockMark(tx: Database, violationId: string, visible: SQL) {
  const [found] = await tx
    .select({
      studentId: dormViolations.studentId,
      closedAt: dormFollowUpMarks.closedAt,
    })
    .from(dormFollowUpMarks)
    .innerJoin(dormViolations, FOLLOW_UP_OF_VIOLATION)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(
      and(
        eq(dormFollowUpMarks.violationId, violationId),
        isNull(dormViolations.removedAt),
        isNull(dormViolations.cancelledAt),
        visible,
      ),
    )
    .for("update", { of: dormFollowUpMarks });
  return found ?? null;
}

async function close(
  tx: Database,
  actor: AccountForAccess,
  violationId: string,
  now: Date,
): Promise<Parsed<null>> {
  const visible = visibleTo(rowLimitForAction(actor, "close_dorm_follow_ups"));
  const found = await lockMark(tx, violationId, visible);
  if (found === null) return MARK_NOT_FOUND;
  if (isOwnRecord(actor.studentId, found.studentId)) return OWN_RECORD;
  if (found.closedAt !== null) return ALREADY_CLOSED;
  await tx
    .update(dormFollowUpMarks)
    .set({ closedBy: actor.id, closedAt: now })
    .where(eq(dormFollowUpMarks.violationId, violationId));
  await tx.insert(dormViolationChanges).values({
    violationId,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
    action: "follow_up_done",
  });
  return { ok: true, value: null };
}

/**
 * "Sudah dilaksanakan": closes the mark of a violation whose Binsik or
 * TKS was carried out later, with who and when, and a line in the log.
 * It cannot be undone, and nothing else of the violation changes.
 * Refused for any role but BAM - KI, BAM - Kabid Sisfo and Pengelola
 * Asrama before anything is read, for the account's own violation, and
 * for one closed already. What was sent is not trusted.
 */
export async function closeFollowUp(
  db: Database,
  actor: AccountForAccess,
  violationId: unknown,
  now: Date,
): Promise<Parsed<null>> {
  if (!may(actor.roles, "close_dorm_follow_ups")) return CLOSE_NOT_ALLOWED;
  if (typeof violationId !== "string" || !isUuid(violationId)) {
    return MARK_NOT_FOUND;
  }
  return db.transaction((tx) => close(tx, actor, violationId, now));
}
