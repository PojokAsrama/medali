import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormHealthStatusChanges,
  dormHealthStatuses,
  healthNotes,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FitnessLimits } from "@/health-notes/fitness-ids";
import type { Parsed } from "@/parsed";
import { holdStudent } from "./change-dorm-health-status";
import { listedResidentName } from "./dorm-health";
import {
  NOT_ALLOWED_TO_REMOVE_NOTES,
  NOTES_ALREADY_REMOVED,
} from "./dorm-health-removal-words";
import { NOT_IN_DORM_HEALTH_LIST } from "./dorm-health-status-words";

/** Whose notes were removed, by name. */
export interface DormNotesRemoved {
  name: string;
}

async function hasRemovedStatus(
  tx: Database,
  studentId: string,
): Promise<boolean> {
  const [found] = await tx
    .select({ studentId: dormHealthStatuses.studentId })
    .from(dormHealthStatuses)
    .where(
      and(
        eq(dormHealthStatuses.studentId, studentId),
        isNotNull(dormHealthStatuses.removedAt),
      ),
    );
  return found !== undefined;
}

async function hasRemovedNotes(
  tx: Database,
  studentId: string,
): Promise<boolean> {
  const [found] = await tx
    .select({ id: healthNotes.id })
    .from(healthNotes)
    .where(
      and(
        eq(healthNotes.studentId, studentId),
        isNotNull(healthNotes.removedAt),
      ),
    )
    .limit(1);
  return found !== undefined;
}

/**
 * Marks the student's live notes and status removed, and logs the
 * removal of the status with the one it was; whether any was removed.
 */
async function markRemoved(
  tx: Database,
  actorId: string,
  studentId: string,
): Promise<boolean> {
  const mark = { removedBy: actorId, removedAt: WRITTEN_NOW };
  const notes = await tx
    .update(healthNotes)
    .set(mark)
    .where(
      and(eq(healthNotes.studentId, studentId), isNull(healthNotes.removedAt)),
    )
    .returning({ id: healthNotes.id });
  const statuses = await tx
    .update(dormHealthStatuses)
    .set(mark)
    .where(
      and(
        eq(dormHealthStatuses.studentId, studentId),
        isNull(dormHealthStatuses.removedAt),
      ),
    )
    .returning({
      status: dormHealthStatuses.status,
      roomId: dormHealthStatuses.roomId,
    });
  for (const { status, roomId } of statuses) {
    await tx.insert(dormHealthStatusChanges).values({
      studentId,
      statusBefore: status,
      statusAfter: null,
      roomBefore: roomId,
      changedBy: actorId,
      changedAt: WRITTEN_NOW,
    });
  }
  return notes.length > 0 || statuses.length > 0;
}

async function remove(
  tx: Database,
  actor: AccountForAccess,
  studentId: string,
  limits: FitnessLimits,
  today: string,
): Promise<Parsed<DormNotesRemoved>> {
  if (!(await holdStudent(tx, studentId))) return NOT_IN_DORM_HEALTH_LIST;
  const reach = rowLimitForAction(actor, "remove_dorm_health_notes");
  const name = await listedResidentName(
    tx,
    actor,
    reach,
    studentId,
    limits,
    today,
  );
  if (name === null) {
    const gone =
      (await hasRemovedNotes(tx, studentId)) ||
      (await hasRemovedStatus(tx, studentId));
    return gone ? NOTES_ALREADY_REMOVED : NOT_IN_DORM_HEALTH_LIST;
  }
  if (!(await markRemoved(tx, actor.id, studentId))) {
    return NOTES_ALREADY_REMOVED;
  }
  return { ok: true, value: { name } };
}

/**
 * "Hapus" on a row of "Mahasiswa asrama yang sakit": marks every health
 * note of the resident and their status removed, with the actor and the
 * time; nothing is erased. Refused, with nothing marked, for a role
 * without the right and for a student the actor's list does not hold. A
 * resident whose notes are already removed is told so. The student is
 * held, so of two removals at the same moment the second waits and is
 * then told the notes are already gone.
 */
export async function removeDormHealthNotes(
  db: Database,
  actor: AccountForAccess,
  studentId: string,
  limits: FitnessLimits,
  today: string,
): Promise<Parsed<DormNotesRemoved>> {
  if (!may(actor.roles, "remove_dorm_health_notes")) {
    return NOT_ALLOWED_TO_REMOVE_NOTES;
  }
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(studentId)) return NOT_IN_DORM_HEALTH_LIST;
  return db.transaction((tx) => remove(tx, actor, studentId, limits, today));
}
