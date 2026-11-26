import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { type CommandedFloor, commandedFloor } from "@/dorms/floor-commanders";
import { readLivedInRoom } from "./own-room";

/**
 * The floor the account commands on `day`, the day on campus: the one of
 * the commander room its student lives in then. Null for an account that
 * may not fill floor attendance, or whose student lives in no commander
 * room.
 */
export async function readCommandedFloor(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  day: string,
): Promise<CommandedFloor | null> {
  if (!may(actor.roles, "fill_floor_attendance")) return null;
  const room = await readLivedInRoom(db, actor.studentId, day);
  return commandedFloor(room);
}
