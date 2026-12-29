import { and, eq, isNull, sql } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import { NOT_REMOVED } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormCareRooms, dormHealthStatuses, students } from "@/db/schema";
import { brokeUniqueRule } from "@/db/unique-violation";
import { WRITTEN_NOW } from "@/db/written-now";
import { readDormDay } from "@/dorms/dorm-day";
import { dormInSql } from "@/dorms/resident-condition";
import { ACTIVE_MEMBER } from "@/mentoring/active-member";
import type { Parsed } from "@/parsed";
import { withoutNullCharacter } from "@/ui/search-text";
import {
  CARE_ROOM_NAME_MAX,
  type CareRoom,
  isCareRoomKind,
} from "./care-room-ids";
import {
  NOT_ALLOWED_TO_KEEP_ROOMS,
  ROOM_GONE,
  ROOM_KIND_REFUSED,
  ROOM_NAME_REFUSED,
  ROOM_NAME_TAKEN,
  ROOM_OCCUPIED,
} from "./care-room-words";
import { holdCareRoom } from "./care-rooms";

/** The database's rule that two rooms on the list never share a name. */
const ONE_NAME_RULE = "dorm_care_rooms_one_name";

/** "Tambah ruang", with what was typed. A name is kept with single spaces. */
export async function addCareRoom(
  db: Database,
  actor: AccountForAccess,
  sent: { name: string; kind: string },
): Promise<Parsed<CareRoom>> {
  if (!may(actor.roles, "manage_dorm_care_rooms")) {
    return NOT_ALLOWED_TO_KEEP_ROOMS;
  }
  const name = withoutNullCharacter(sent.name).trim().replace(/\s+/g, " ");
  if (name === "" || name.length > CARE_ROOM_NAME_MAX) return ROOM_NAME_REFUSED;
  if (!isCareRoomKind(sent.kind)) return ROOM_KIND_REFUSED;
  const values = { name, kind: sent.kind, addedBy: actor.id };
  try {
    // A step of its own, so a refused name does not end the caller's.
    const [room] = await db.transaction((tx) =>
      tx.insert(dormCareRooms).values(values).returning({
        id: dormCareRooms.id,
        name: dormCareRooms.name,
        kind: dormCareRooms.kind,
      }),
    );
    if (!room) throw new Error("The care room was not added.");
    return { ok: true, value: room };
  } catch (error) {
    if (brokeUniqueRule(error, ONE_NAME_RULE)) return ROOM_NAME_TAKEN;
    throw error;
  }
}

/** Whether a resident of today is in the room. One who left the dorm is not. */
async function isOccupied(
  tx: Database,
  roomId: string,
  today: string,
): Promise<boolean> {
  const dormDay = await readDormDay(tx, today);
  const [found] = await tx
    .select({ studentId: dormHealthStatuses.studentId })
    .from(dormHealthStatuses)
    .innerJoin(students, eq(students.id, dormHealthStatuses.studentId))
    .where(
      and(
        eq(dormHealthStatuses.roomId, roomId),
        isNull(dormHealthStatuses.removedAt),
        NOT_REMOVED,
        ACTIVE_MEMBER,
        sql`${dormInSql(dormDay)} is not null`,
      ),
    )
    .limit(1);
  return found !== undefined;
}

/**
 * "Hapus" of a room: marks it removed, with who and when, so it is no
 * longer offered and past stays keep its name. Refused while a resident
 * is in it. The room is held, so nobody is put in it meanwhile.
 */
export async function removeCareRoom(
  db: Database,
  actor: AccountForAccess,
  roomId: string,
  today: string,
): Promise<Parsed<CareRoom>> {
  if (!may(actor.roles, "manage_dorm_care_rooms")) {
    return NOT_ALLOWED_TO_KEEP_ROOMS;
  }
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(roomId)) return ROOM_GONE;
  return db.transaction(async (tx) => {
    const room = await holdCareRoom(tx, roomId, "update");
    if (room === null) return ROOM_GONE;
    if (await isOccupied(tx, roomId, today)) return ROOM_OCCUPIED;
    await tx
      .update(dormCareRooms)
      .set({ removedBy: actor.id, removedAt: WRITTEN_NOW })
      .where(eq(dormCareRooms.id, roomId));
    return { ok: true, value: room };
  });
}
