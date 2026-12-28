import { mayWhereFloorIsOpen } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import { readFloorCommander } from "./commander-rooms";
import { mayOnFloor } from "./floor-switches";
import { readLivedInRoom } from "./own-room";

/**
 * The floor the account commands on `day`, the day on campus: the one
 * whose commander room on that day is the room its student lives in
 * then. Null for an account that may not fill floor attendance, for one
 * paused from it while the floor is switched off, or whose student lives
 * in no commander room that day.
 */
export async function readCommandedFloor(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  day: string,
): Promise<CommandedFloor | null> {
  const action = "fill_floor_attendance";
  if (!mayWhereFloorIsOpen(actor.roles, action)) return null;
  const room = await readLivedInRoom(db, actor.studentId, day);
  if (room === null) return null;
  const floor = commanderFloorOf(room);
  if (floor === null) return null;
  const commander = await readFloorCommander(db, floor, day);
  if (commander.room !== room.number) return null;
  const allowed = await mayOnFloor(db, actor, action, floor, day);
  return allowed ? floor : null;
}
