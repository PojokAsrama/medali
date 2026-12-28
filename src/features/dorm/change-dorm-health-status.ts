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
import type { CareRoom } from "./care-room-ids";
import { ROOM_GONE, ROOM_NOT_CHOSEN } from "./care-room-words";
import { holdCareRoom, readCareRooms } from "./care-rooms";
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

/** A kept status: whose it is, by name, what it is now and in which room. */
export interface DormStatusChanged {
  name: string;
  status: DormHealthStatus;
  room: CareRoom | null;
}

/** Where a resident is cared for: a status, and for Isolasi Asrama a room. */
interface Place {
  status: DormHealthStatus;
  roomId: string | null;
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

async function placeBefore(
  tx: Database,
  studentId: string,
): Promise<Place | null> {
  const [kept] = await tx
    .select({
      status: dormHealthStatuses.status,
      roomId: dormHealthStatuses.roomId,
    })
    .from(dormHealthStatuses)
    .where(
      and(
        eq(dormHealthStatuses.studentId, studentId),
        isNull(dormHealthStatuses.removedAt),
      ),
    );
  return kept ?? null;
}

/**
 * The room to keep with a status: none for a status other than Isolasi
 * Asrama, which takes none; otherwise the room sent, held until the
 * change ends. Refused without a room when there are rooms to choose
 * from, and with one no longer on the list.
 */
async function roomFor(
  tx: Database,
  status: DormHealthStatus,
  sentRoomId: string | null,
): Promise<Parsed<CareRoom | null>> {
  if (status !== "dorm_isolation") {
    return sentRoomId === null ? { ok: true, value: null } : ROOM_GONE;
  }
  if (sentRoomId === null) {
    const rooms = await readCareRooms(tx);
    return rooms.length === 0 ? { ok: true, value: null } : ROOM_NOT_CHOSEN;
  }
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(sentRoomId)) return ROOM_GONE;
  const room = await holdCareRoom(tx, sentRoomId, "share");
  return room === null ? ROOM_GONE : { ok: true, value: room };
}

/**
 * Keeps the place in place of the one before, a removed one among them,
 * and logs the change. A move to another room keeps who set the status
 * and when, as the status itself did not change.
 */
async function keep(
  tx: Database,
  actorId: string,
  studentId: string,
  before: Place | null,
  after: Place,
): Promise<void> {
  const changed = {
    ...after,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
    removedBy: null,
    removedAt: null,
  };
  const isRoomAlone = before?.status === after.status;
  await tx
    .insert(dormHealthStatuses)
    .values({ studentId, ...changed })
    .onConflictDoUpdate({
      target: dormHealthStatuses.studentId,
      set: isRoomAlone ? { roomId: after.roomId } : changed,
    });
  await tx.insert(dormHealthStatusChanges).values({
    studentId,
    statusBefore: before?.status ?? null,
    statusAfter: after.status,
    roomBefore: before?.roomId ?? null,
    roomAfter: after.roomId,
    changedBy: actorId,
    changedAt: WRITTEN_NOW,
  });
}

async function change(
  tx: Database,
  actor: AccountForAccess,
  studentId: string,
  status: DormHealthStatus,
  sentRoomId: string | null,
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
  const room = await roomFor(tx, status, sentRoomId);
  if (!room.ok) return room;
  const before = await placeBefore(tx, studentId);
  const after = { status, roomId: room.value?.id ?? null };
  const isSame = before?.status === status && before.roomId === after.roomId;
  if (!isSame) await keep(tx, actor.id, studentId, before, after);
  return { ok: true, value: { name, status, room: room.value } };
}

/**
 * "Status" of a row of "Mahasiswa asrama yang sakit": kept as the work
 * of the actor, and logged with the status before it. Refused, with
 * nothing kept, for a role without the right to change it, for a value
 * outside the six, for a student the actor's list does not hold, and for
 * Isolasi Asrama without its room.
 * The student is held, so two changes at the same moment are kept one
 * after the other. A change to the same status and room keeps and logs
 * nothing.
 */
export async function changeDormHealthStatus(
  db: Database,
  actor: AccountForAccess,
  studentId: string,
  sentStatus: string,
  limits: FitnessLimits,
  today: string,
  sentRoomId: string | null = null,
): Promise<Parsed<DormStatusChanged>> {
  if (!may(actor.roles, "change_dorm_health_status")) {
    return NOT_ALLOWED_TO_CHANGE_STATUS;
  }
  if (!isDormHealthStatus(sentStatus)) return NOT_A_DORM_HEALTH_STATUS;
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(studentId)) return NOT_IN_DORM_HEALTH_LIST;
  const status = sentStatus;
  return db.transaction((tx) =>
    change(tx, actor, studentId, status, sentRoomId, limits, today),
  );
}
