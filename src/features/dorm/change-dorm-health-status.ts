import { and, eq, isNull } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  dormHealthStatusChanges,
  dormHealthStatuses,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { FitnessLimits } from "@/health-notes/fitness-ids";
import type { Parsed } from "@/parsed";
import { listedResidentName } from "./dorm-health";
import {
  type DormHealthStatus,
  isDormHealthStatus,
} from "./dorm-health-status-ids";
import {
  NOT_A_DORM_HEALTH_STATUS,
  NOT_ALLOWED_TO_CHANGE_STATUS,
  NOT_IN_DORM_HEALTH_LIST,
} from "./dorm-health-status-words";

/** A kept status: whose it is, by name, and what it is now. */
export interface DormStatusChanged {
  name: string;
  status: DormHealthStatus;
}

/**
 * Holds the student until the change ends, so a second change of the
 * same student waits here for the first and then sees what it kept.
 */
export async function holdStudent(
  tx: Database,
  studentId: string,
): Promise<boolean> {
  const [held] = await tx
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId))
    .for("update");
  return held !== undefined;
}

async function statusBefore(
  tx: Database,
  studentId: string,
): Promise<DormHealthStatus | null> {
  const [kept] = await tx
    .select({ status: dormHealthStatuses.status })
    .from(dormHealthStatuses)
    .where(
      and(
        eq(dormHealthStatuses.studentId, studentId),
        isNull(dormHealthStatuses.removedAt),
      ),
    );
  return kept?.status ?? null;
}

/**
 * Keeps the status in place of the one before, a removed one among
 * them, and logs the change.
 */
async function keep(
  tx: Database,
  actorId: string,
  studentId: string,
  before: DormHealthStatus | null,
  after: DormHealthStatus,
): Promise<void> {
  const changed = {
    status: after,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
    removedBy: null,
    removedAt: null,
  };
  await tx
    .insert(dormHealthStatuses)
    .values({ studentId, ...changed })
    .onConflictDoUpdate({ target: dormHealthStatuses.studentId, set: changed });
  await tx.insert(dormHealthStatusChanges).values({
    studentId,
    statusBefore: before,
    statusAfter: after,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
  });
}

async function change(
  tx: Database,
  actor: AccountForAccess,
  studentId: string,
  after: DormHealthStatus,
  limits: FitnessLimits,
  today: string,
): Promise<Parsed<DormStatusChanged>> {
  if (!(await holdStudent(tx, studentId))) return NOT_IN_DORM_HEALTH_LIST;
  const reach = rowLimitForAction(actor, "change_dorm_health_status");
  const name = await listedResidentName(
    tx,
    actor,
    reach,
    studentId,
    limits,
    today,
  );
  if (name === null) return NOT_IN_DORM_HEALTH_LIST;
  const before = await statusBefore(tx, studentId);
  if (before !== after) await keep(tx, actor.id, studentId, before, after);
  return { ok: true, value: { name, status: after } };
}

/**
 * "Status" of a row of "Mahasiswa asrama yang sakit": kept as the work
 * of the actor, and logged with the status before it. Refused, with
 * nothing kept, for a role without the right to change it, for a value
 * outside the six, and for a student the actor's list does not hold.
 * The student is held, so two changes at the same moment are kept one
 * after the other. A change to the same status keeps and logs nothing.
 */
export async function changeDormHealthStatus(
  db: Database,
  actor: AccountForAccess,
  studentId: string,
  sentStatus: string,
  limits: FitnessLimits,
  today: string,
): Promise<Parsed<DormStatusChanged>> {
  if (!may(actor.roles, "change_dorm_health_status")) {
    return NOT_ALLOWED_TO_CHANGE_STATUS;
  }
  if (!isDormHealthStatus(sentStatus)) return NOT_A_DORM_HEALTH_STATUS;
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(studentId)) return NOT_IN_DORM_HEALTH_LIST;
  const after = sentStatus;
  return db.transaction((tx) =>
    change(tx, actor, studentId, after, limits, today),
  );
}
