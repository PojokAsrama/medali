import { and, eq, isNull } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormMealDuties } from "@/db/schema";
import type { CommandedFloor, CommanderDorm } from "@/dorms/floor-commanders";
import { isFloorOpen } from "./floor-switches";
import { readOfficerDorm } from "./meal-officers";

type Filler = Pick<Account, "roles" | "studentId">;

/**
 * The dorm whose meals the student fills as the officer on duty on a date:
 * the one they live in that day. Null when not on duty.
 */
export async function readMealDutyDorm(
  db: Database,
  { studentId, roles }: Filler,
  day: string,
): Promise<CommanderDorm | null> {
  if (studentId === null || !may(roles, "fill_meal_duty")) return null;
  const [duty] = await db
    .select({ id: dormMealDuties.id })
    .from(dormMealDuties)
    .where(
      and(
        eq(dormMealDuties.studentId, studentId),
        eq(dormMealDuties.day, day),
        isNull(dormMealDuties.removedAt),
      ),
    )
    .limit(1);
  return duty ? readOfficerDorm(db, studentId, day) : null;
}

/** Whether the officer fills this floor on the date: of their dorm and on. */
export async function isMealDutyFloor(
  db: Database,
  filler: Filler,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  if ((await readMealDutyDorm(db, filler, day)) !== floor.dorm) return false;
  return isFloorOpen(db, floor, day);
}
