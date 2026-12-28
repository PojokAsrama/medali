import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { dormFloorAttendanceSwitches } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import type { FloorSwitchChange } from "./floor-switch-input";
import { NOT_SWITCHER, PAST_OPENING } from "./floor-switch-messages";

/**
 * "Nyalakan" or "Matikan" of a floor's presensi on "Komandan lantai".
 * Each change is added with who and when, and none is changed or removed;
 * attendance already saved is not touched. Refused for an account that
 * may not turn floors on, and for a date before today on campus.
 */
export async function changeFloorSwitch(
  db: Database,
  actor: Pick<Account, "id" | "roles">,
  change: FloorSwitchChange,
  moment: Date = new Date(),
): Promise<Parsed<null>> {
  if (!may(actor.roles, "open_floor_attendance")) return NOT_SWITCHER;
  const { floor, opensOn } = change;
  if (opensOn !== null && opensOn < campusDay(moment)) return PAST_OPENING;
  await db.insert(dormFloorAttendanceSwitches).values({
    ...floor,
    opensOn,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
  });
  return { ok: true, value: null };
}
