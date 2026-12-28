import { and, desc, eq } from "drizzle-orm";
import { may, mayWhereFloorIsOpen } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Action } from "@/auth/roles";
import type { Database } from "@/db/connect";
import { accounts, dormFloorAttendanceSwitches } from "@/db/schema";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import type { FloorSwitch } from "./floor-switch-words";
import { readLivedInRoom } from "./own-room";

type Actor = Pick<Account, "roles" | "studentId">;

const switches = dormFloorAttendanceSwitches;

/** Whether the floor attendance of a floor is open in MEDALI on `day`. */
export async function isFloorOpen(
  db: Database,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  const [newest] = await db
    .select({ opensOn: switches.opensOn })
    .from(switches)
    .where(and(eq(switches.dorm, floor.dorm), eq(switches.floor, floor.floor)))
    .orderBy(desc(switches.changedAt))
    .limit(1);
  const opensOn = newest?.opensOn ?? null;
  return opensOn !== null && opensOn <= day;
}

/** Whether the account may do an action on a floor on `day`. */
export async function mayOnFloor(
  db: Database,
  actor: Actor,
  action: Action,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  if (may(actor.roles, action)) return true;
  if (!mayWhereFloorIsOpen(actor.roles, action)) return false;
  return isFloorOpen(db, floor, day);
}

/** The same on the floor the account's own student lives on that day. */
export async function mayOnOwnFloor(
  db: Database,
  actor: Actor,
  action: Action,
  day: string,
): Promise<boolean> {
  if (may(actor.roles, action)) return true;
  if (!mayWhereFloorIsOpen(actor.roles, action)) return false;
  const room = await readLivedInRoom(db, actor.studentId, day);
  if (room === null) return false;
  const floor = commanderFloorOf(room);
  return floor !== null && isFloorOpen(db, floor, day);
}

/** The newest change of the switch of each floor that was ever changed. */
export async function readFloorSwitches(db: Database): Promise<FloorSwitch[]> {
  const rows = await db
    .selectDistinctOn([switches.dorm, switches.floor], {
      dorm: switches.dorm,
      floor: switches.floor,
      opensOn: switches.opensOn,
      changedBy: accounts.name,
      changedAt: switches.changedAt,
    })
    .from(switches)
    .innerJoin(accounts, eq(accounts.id, switches.changedBy))
    .orderBy(switches.dorm, switches.floor, desc(switches.changedAt));
  return rows;
}
