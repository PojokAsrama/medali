import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { readDormDay } from "@/dorms/dorm-day";
import type { DormId } from "@/dorms/dorms";
import type { Parsed } from "@/parsed";
import {
  ASSIGN_NOT_FOUND,
  FIRST_ROOM_MISSING,
  ROOM_EMPTY,
} from "./cleaning-messages";
import { parseStartsOn } from "./cleaning-place-input";
import { lockRoom } from "./room-lock";
import { readRoomsWithStudents } from "./rooms-with-students";

/** Where a place starts, as a form sends it, not trusted. */
export interface SentStart {
  /** The room that holds the place in week 1: its floor is the place's. */
  roomId: string;
  /** The Senin week 1 starts. */
  startsOn: string;
}

/** Where a place starts, as the place keeps it. */
export interface KeptStart {
  floor: number;
  firstRoomId: string;
  startsOn: string;
}

/**
 * Checks where a place of `dorm` starts: a room of that dorm with
 * students on `today`, which gives the floor too, and a Senin. The room
 * the place starts at already, `keptRoomId`, is taken also once nobody
 * lives there. The room is held until the change ends.
 */
export async function checkStart(
  tx: Database,
  dorm: DormId,
  sent: SentStart,
  keptRoomId: string | null,
  today: string,
): Promise<Parsed<KeptStart>> {
  if (sent.roomId === "") return FIRST_ROOM_MISSING;
  if (!isUuid(sent.roomId)) return ASSIGN_NOT_FOUND;
  const startsOn = parseStartsOn(sent.startsOn);
  if (!startsOn.ok) return startsOn;
  const room = await lockRoom(tx, sent.roomId);
  if (!room || room.dorm !== dorm) return ASSIGN_NOT_FOUND;
  if (room.id !== keptRoomId) {
    const rooms = await readRoomsWithStudents(
      tx,
      dorm,
      await readDormDay(tx, today),
    );
    if (!rooms.some((each) => each.id === room.id)) return ROOM_EMPTY;
  }
  return {
    ok: true,
    value: {
      floor: room.floor,
      firstRoomId: room.id,
      startsOn: startsOn.value,
    },
  };
}
