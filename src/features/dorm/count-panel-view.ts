import type { CampusMoment } from "@/academic-periods/campus-clock";
import type { Database } from "@/db/connect";
import type { CommandedFloor, CommanderDorm } from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import type { ActivityRow } from "./activity-row";
import { readParticipants } from "./count-participants";
import { readStoredCount } from "./count-store";
import { type CountPanelView, chosenActivity, hasStarted } from "./count-view";
import { readFloorPanel } from "./floor-attendance-panel";
import { leaveMarksAt } from "./leave-marks";
import { readApprovedLeaves, spanOfHeld } from "./leave-store";

/**
 * "Penghitungan kehadiran" of a day, for an account that may count: the
 * activity it opens on and, once that has started, its participants with
 * the count kept for it and those approved leave covers. One whose
 * attendance the floor commanders fill opens on nothing to count, but for
 * staff who may fill any floor, given as `floors` with the floor picked
 * and the dorms whose floors they may fill: they fill a floor of those
 * as its commander would; a floor of another dorm is not read. Only that
 * activity is read. Null for a day without activities.
 */
export async function loadCountPanel(
  db: Database,
  activities: ActivityRow[],
  day: string,
  wantedId: string | null,
  now: CampusMoment,
  floors: {
    floor: CommandedFloor | null;
    dorms: readonly CommanderDorm[];
  } | null = null,
): Promise<CountPanelView | null> {
  const chosen = chosenActivity(activities, wantedId, day, now);
  if (chosen === null) return null;
  const activity = heldOn(chosen, day);
  if (activity.byFloorCommanders && floors !== null) {
    const { floor, dorms } = floors;
    if (dorms.length === 0) return { kind: "by_commanders", activity };
    if (floor === null || !dorms.includes(floor.dorm)) {
      return { kind: "floors", activity, dorms, floor: null };
    }
    const panel = await readFloorPanel(db, activity, floor, day, now);
    return { kind: "floors", activity, dorms, floor: panel };
  }
  if (activity.byFloorCommanders) return { kind: "by_commanders", activity };
  const held = { ...activity, day };
  if (!hasStarted(held, now)) {
    return { kind: "not_started", activity };
  }
  const [participants, stored, leaves] = await Promise.all([
    readParticipants(db, activity, day),
    readStoredCount(db, activity.id, day),
    readApprovedLeaves(db, spanOfHeld(held)),
  ]);
  const ids = participants.map((participant) => participant.id);
  const onLeave = leaveMarksAt(leaves, ids, held);
  if (stored === null) {
    return { kind: "open", activity, participants, kept: null, onLeave };
  }
  const { id: _id, ...kept } = stored;
  return { kind: "open", activity, participants, kept, onLeave };
}
