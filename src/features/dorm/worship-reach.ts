import { and, eq, isNull } from "drizzle-orm";
import { may, type ReligionReach, worshipReachOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormWorshipDuties } from "@/db/schema";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import {
  WORSHIP_GROUP_RELIGIONS,
  type WorshipGroup,
} from "@/dorms/worship-groups";
import { RELIGIONS } from "@/religions";
import { isFloorOpen } from "./floor-switches";
import { readLivedInRoom } from "./own-room";
import { isResidentOfGroup } from "./worship-officers";

type Filler = Pick<Account, "roles" | "studentId">;

const duties = dormWorshipDuties;

/** The group the student is on duty for on a date, or null. */
export async function readDutyGroup(
  db: Database,
  filler: Filler,
  day: string,
): Promise<WorshipGroup | null> {
  const { studentId, roles } = filler;
  if (studentId === null || !may(roles, "fill_worship_duty")) return null;
  const rows = await db
    .select({ group: duties.group })
    .from(duties)
    .where(
      and(
        eq(duties.studentId, studentId),
        eq(duties.day, day),
        isNull(duties.removedAt),
      ),
    );
  // A duty left from before a change of religion does not count.
  for (const { group } of rows) {
    if (await isResidentOfGroup(db, { group, studentId }, day)) return group;
  }
  return null;
}

/**
 * Whether an officer of the group fills this floor on the date: only one
 * switched on, and for Islam only the floor they live on that day.
 */
export async function isDutyFloor(
  db: Database,
  filler: Filler,
  group: WorshipGroup,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  if (group === "islam") {
    const room = await readLivedInRoom(db, filler.studentId, day);
    const own = room === null ? null : commanderFloorOf(room);
    if (own?.dorm !== floor.dorm || own.floor !== floor.floor) return false;
  }
  return isFloorOpen(db, floor, day);
}

/** Whose worship attendance the account fills on a floor on a date. */
export interface WorshipFill {
  religions: ReligionReach;
  /** Whether a duty of the date gives Haid and Mandi wajib here. */
  dutySeesReasons: boolean;
}

/** By its roles on any floor, and by a duty of the date on the floors of the duty. */
export async function readWorshipFill(
  db: Database,
  filler: Filler,
  floor: CommandedFloor,
  day: string,
): Promise<WorshipFill> {
  const byRole = worshipReachOf(filler.roles);
  const none = { religions: byRole, dutySeesReasons: false };
  if (byRole === "every_religion") return none;
  const group = await readDutyGroup(db, filler, day);
  if (group === null) return none;
  if (!(await isDutyFloor(db, filler, group, floor, day))) return none;
  const reached = [...byRole, ...WORSHIP_GROUP_RELIGIONS[group]];
  return {
    religions: RELIGIONS.filter((religion) => reached.includes(religion)),
    dutySeesReasons: group === "islam",
  };
}
