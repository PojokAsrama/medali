import { eq, or } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormCleaningPlaces, dormRooms } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormDay } from "@/dorms/resident-condition";
import type { FileStore } from "@/files/file-store";
import type { Parsed } from "@/parsed";
import { dropDutiesFrom } from "./cleaning-duties";
import { dropPhotoFiles } from "./cleaning-proof-store";
import { NOT_ALLOWED } from "./not-allowed";
import { NO_PERIOD } from "./place-resident";
import { NOT_FOUND, parseId } from "./room-input";
import { countTaken, lockRoom } from "./room-lock";
import { freeStalePlacesIn } from "./stale-places";

function stillLivedIn(number: string) {
  return {
    ok: false,
    error: `Kamar ${number} masih terisi. Kosongkan kamar dulu.`,
  } as const;
}

/**
 * Holds the cleaning places that start at a room or stay in it until their
 * start, before the room: its removal empties both, and every change to a
 * place holds the place first, so the two never wait for each other.
 */
async function lockPlacesOf(tx: Database, roomId: string) {
  await tx
    .select({ id: dormCleaningPlaces.id })
    .from(dormCleaningPlaces)
    .where(
      or(
        eq(dormCleaningPlaces.firstRoomId, roomId),
        eq(dormCleaningPlaces.heldRoomId, roomId),
      ),
    )
    .orderBy(dormCleaningPlaces.id)
    .for("update");
}

async function removeEmpty(
  tx: Database,
  dormDay: DormDay,
  roomId: string,
  day: string,
): Promise<Parsed<{ number: string; photoKeys: string[] }>> {
  await lockPlacesOf(tx, roomId);
  const room = await lockRoom(tx, roomId);
  if (!room) return NOT_FOUND;
  await freeStalePlacesIn(tx, dormDay, room.id);
  if ((await countTaken(tx, room.id)) > 0) return stillLivedIn(room.number);
  const photoKeys = await dropDutiesFrom(tx, room.id, day);
  await tx.delete(dormRooms).where(eq(dormRooms.id, room.id));
  return { ok: true, value: { number: room.number, photoKeys } };
}

/**
 * Removes a room that has no residents, and gives back its number. A room
 * with residents is refused. The residents counted are those who live in
 * the dorm on the day, today on campus when none is given. While no
 * academic period runs they cannot be counted, so no room is removed
 * then. Its cleaning duties from that day on go with it; those before it
 * stay, with the room's number. The photos sent for the duties it takes
 * leave `store` once it is removed.
 */
export async function removeRoom(
  db: Database,
  actor: Pick<Account, "roles">,
  sentRoomId: string,
  day = campusDay(),
  store: FileStore | null = null,
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_rooms")) return NOT_ALLOWED;
  const roomId = parseId(sentRoomId);
  if (!roomId.ok) return roomId;
  const dormDay = await readDormDay(db, day);
  if (dormDay === null) return NO_PERIOD;
  const removed = await db.transaction((tx) =>
    removeEmpty(tx, dormDay, roomId.value, day),
  );
  if (!removed.ok) return removed;
  await dropPhotoFiles(store, removed.value.photoKeys);
  return { ok: true, value: removed.value.number };
}
