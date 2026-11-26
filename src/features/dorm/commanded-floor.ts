import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import { readFloorCommander } from "./commander-rooms";
import { readLivedInRoom } from "./own-room";

/**
 * The floor the account commands on `day`, the day on campus: the one
 * whose commander room on that day is the room its student lives in
 * then. Null for an account that may not fill floor attendance, or whose
 * student lives in no commander room that day.
 */
export async function readCommandedFloor(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  day: string,
): Promise<CommandedFloor | null> {
  if (!may(actor.roles, "fill_floor_attendance")) return null;
  const room = await readLivedInRoom(db, actor.studentId, day);
  if (room === null) return null;
  const floor = commanderFloorOf(room);
  if (floor === null) return null;
  const commander = await readFloorCommander(db, floor, day);
  return commander.room === room.number ? floor : null;
}
