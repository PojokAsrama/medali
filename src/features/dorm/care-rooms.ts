import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormCareRooms, dormHealthStatuses } from "@/db/schema";
import type { CareRoom } from "./care-room-ids";

const ROOM_FIELDS = {
  id: dormCareRooms.id,
  name: dormCareRooms.name,
  kind: dormCareRooms.kind,
};

/** The rooms on the list "Ruang perawatan", by name; a removed one is left out. */
export async function readCareRooms(db: Database): Promise<CareRoom[]> {
  return db
    .select(ROOM_FIELDS)
    .from(dormCareRooms)
    .where(isNull(dormCareRooms.removedAt))
    .orderBy(asc(dormCareRooms.name), asc(dormCareRooms.id));
}

/**
 * A room still on the list, held until the change ends: shared by those
 * who give it to a resident, and alone by who removes it, so a room is
 * never given away while it leaves the list. Null when it is not there.
 */
export async function holdCareRoom(
  tx: Database,
  roomId: string,
  hold: "share" | "update",
): Promise<CareRoom | null> {
  const [room] = await tx
    .select(ROOM_FIELDS)
    .from(dormCareRooms)
    .where(and(eq(dormCareRooms.id, roomId), isNull(dormCareRooms.removedAt)))
    .for(hold);
  return room ?? null;
}

/**
 * The room each of these students was given last with a status that still
 * stands, by student. The caller decides whose rows the account may read.
 */
export async function readRoomsOf(
  db: Database,
  studentIds: readonly string[],
): Promise<Record<string, CareRoom>> {
  if (studentIds.length === 0) return {};
  const kept = await db
    .select({ studentId: dormHealthStatuses.studentId, ...ROOM_FIELDS })
    .from(dormHealthStatuses)
    .innerJoin(dormCareRooms, eq(dormCareRooms.id, dormHealthStatuses.roomId))
    .where(
      and(
        inArray(dormHealthStatuses.studentId, [...studentIds]),
        isNull(dormHealthStatuses.removedAt),
        isNotNull(dormHealthStatuses.roomId),
        isNull(dormCareRooms.removedAt),
      ),
    );
  const byStudent: Record<string, CareRoom> = {};
  for (const { studentId, ...room } of kept) byStudent[studentId] = room;
  return byStudent;
}
