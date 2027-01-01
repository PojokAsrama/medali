import { and, desc, eq } from "drizzle-orm";
import { type AccountForAccess, may, mayWhereFloorIsOpen } from "@/auth/access";
import type { Action } from "@/auth/roles";
import type { Database } from "@/db/connect";
import { accounts, dormFloorAttendanceSwitches } from "@/db/schema";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import type { FloorSwitch } from "./floor-switch-words";
import { readLivedInRoom } from "./own-room";

type Actor = Pick<AccountForAccess, "roles" | "studentId">;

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
  return livesOnOpenFloor(db, actor.studentId, day);
}

/** Whether a student lives on a floor that is open on `day`. */
export async function livesOnOpenFloor(
  db: Database,
  studentId: string | null,
  day: string,
): Promise<boolean> {
  const room = await readLivedInRoom(db, studentId, day);
  const floor = commanderFloorOf(room);
  return floor !== null && isFloorOpen(db, floor, day);
}

/** A change of the switch of a floor, as kept. */
export interface SwitchChange {
  dorm: string;
  floor: number;
  opensOn: string | null;
  changedAt: Date;
}

/** Every change of every switch, the newest first. */
export async function readSwitchChanges(db: Database): Promise<SwitchChange[]> {
  return db
    .select({
      dorm: switches.dorm,
      floor: switches.floor,
      opensOn: switches.opensOn,
      changedAt: switches.changedAt,
    })
    .from(switches)
    .orderBy(desc(switches.changedAt));
}

/**
 * Whether a floor was open at a moment of `day`, by the newest change made
 * up to then. `changes` has the newest first.
 */
function wasFloorOpen(
  changes: readonly SwitchChange[],
  floor: { dorm: string; floor: number },
  day: string,
  moment: Date,
): boolean {
  const last = changes.find(
    (each) =>
      each.dorm === floor.dorm &&
      each.floor === floor.floor &&
      each.changedAt <= moment,
  );
  const opensOn = last?.opensOn ?? null;
  return opensOn !== null && opensOn <= day;
}

/** Whether a floor was open from the start to the end of a time of `day`. */
export function wasFloorOpenAllOf(
  changes: readonly SwitchChange[],
  floor: { dorm: string; floor: number },
  day: string,
  { start, end }: { start: Date; end: Date },
): boolean {
  const since = changes.filter(
    ({ changedAt }) => changedAt > start && changedAt <= end,
  );
  return [start, ...since.map(({ changedAt }) => changedAt)].every((moment) =>
    wasFloorOpen(changes, floor, day, moment),
  );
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
