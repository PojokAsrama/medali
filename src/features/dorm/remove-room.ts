import { eq } from "drizzle-orm";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormRooms } from "@/db/schema";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormDay } from "@/dorms/resident-condition";
import type { Parsed } from "@/parsed";
import { dropDutiesFrom } from "./cleaning-duties";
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

async function removeEmpty(
  tx: Database,
  dormDay: DormDay,
  roomId: string,
  day: string,
): Promise<Parsed<string>> {
  const room = await lockRoom(tx, roomId);
  if (!room) return NOT_FOUND;
  await freeStalePlacesIn(tx, dormDay, room.id);
  if ((await countTaken(tx, room.id)) > 0) return stillLivedIn(room.number);
  await dropDutiesFrom(tx, room.id, day);
  await tx.delete(dormRooms).where(eq(dormRooms.id, room.id));
  return { ok: true, value: room.number };
}

/**
 * Removes a room that has no residents, and gives back its number. A room
 * with residents is refused. The residents counted are those who live in
 * the dorm on the day, today on campus when none is given. While no
 * academic period runs they cannot be counted, so no room is removed
 * then. Its cleaning duties from that day on go with it; those before it
 * stay, with the room's number.
 */
export async function removeRoom(
  db: Database,
  actor: Pick<Account, "roles">,
  sentRoomId: string,
  day = campusDay(),
): Promise<Parsed<string>> {
  if (!may(actor.roles, "manage_dorm_rooms")) return NOT_ALLOWED;
  const roomId = parseId(sentRoomId);
  if (!roomId.ok) return roomId;
  const dormDay = await readDormDay(db, day);
  if (dormDay === null) return NO_PERIOD;
  return db.transaction((tx) => removeEmpty(tx, dormDay, roomId.value, day));
}
