import { dormReachForAction } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Action } from "@/auth/roles";
import type { Database } from "@/db/connect";
import {
  type CommanderDorm,
  commanderDormsReached,
} from "@/dorms/floor-commanders";
import { readLivedInRoom } from "./own-room";

/**
 * The dorms with floor commanders on whose floors the account may do
 * `action` on `day`: both, or for a role kept to its own dorm only the
 * dorm of the room its student lives in that day, or none.
 */
export async function readCommanderDormsReached(
  db: Database,
  actor: Pick<Account, "roles" | "studentId">,
  action: Action,
  day: string,
): Promise<readonly CommanderDorm[]> {
  const reach = dormReachForAction(actor.roles, action);
  if (reach !== "own_dorm") return commanderDormsReached(reach, null);
  const room = await readLivedInRoom(db, actor.studentId, day);
  return commanderDormsReached(reach, room?.dorm ?? null);
}
