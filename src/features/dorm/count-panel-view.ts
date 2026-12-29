import type { CampusMoment } from "@/academic-periods/campus-clock";
import type { ReligionReach } from "@/auth/access";
import type { Database } from "@/db/connect";
import type { CommandedFloor, CommanderDorm } from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import {
  type ActivityRow,
  isFilledByKerohanian,
  isFilledByKonsumsi,
} from "./activity-row";
import { readParticipants } from "./count-participants";
import { readStoredCount } from "./count-store";
import { type CountPanelView, chosenActivity, hasStarted } from "./count-view";
import { readFloorPanel } from "./floor-attendance-panel";
import { NO_SIGHT, type ReasonSight } from "./floor-choices";
import { leaveMarksAt } from "./leave-marks";
import { readApprovedLeaves, spanOfHeld } from "./leave-store";

/** An account that fills no worship attendance. */
const NO_WORSHIP = { dorms: [], religions: [] };

/**
 * "Penghitungan kehadiran" of a day, for an account that may count: the
 * activity it opens on and, once that has started, its participants with
 * the count kept for it and those approved leave covers. One whose
 * attendance is filled by floor opens on nothing to count, but for
 * those who may fill floors, given as `floors` with the floor picked
 * and the dorms whose floors they may fill, apart for the activities
 * BAM - Kerohanian fills: they fill a floor of those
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
    /**
     * The same for the activities BAM - Kerohanian fills, and the
     * religions of those it fills there; none when left out.
     */
    worship?: {
      dorms: readonly CommanderDorm[];
      religions: ReligionReach;
    };
    /** The same for the activities Konsumsi fills; none when left out. */
    meal?: readonly CommanderDorm[];
    /** The dorms the account may make "Laporan akumulasi" of; none when left out. */
    recap?: readonly CommanderDorm[];
    /** Where the account sees Haid and Mandi wajib; nowhere when left out. */
    sight?: ReasonSight;
  } | null = null,
): Promise<CountPanelView | null> {
  const chosen = chosenActivity(activities, wantedId, day, now);
  if (chosen === null) return null;
  const activity = heldOn(chosen, day);
  if (activity.byFloorCommanders && floors !== null) {
    const { floor } = floors;
    let filled: { dorms: readonly CommanderDorm[]; religions: ReligionReach } =
      { dorms: floors.dorms, religions: "every_religion" };
    if (isFilledByKerohanian(activity)) filled = floors.worship ?? NO_WORSHIP;
    if (isFilledByKonsumsi(activity)) {
      filled = { dorms: floors.meal ?? [], religions: "every_religion" };
    }
    const { dorms, religions } = filled;
    if (dorms.length === 0) return { kind: "by_commanders", activity };
    // A report names the whole floor, so it needs every religion.
    const fillsAll = religions === "every_religion";
    // The same floors as for a report of one: those it fills, once started.
    const mayRecap =
      fillsAll &&
      day === now.day &&
      hasStarted({ ...activity, day }, now) &&
      dorms.some((dorm) => floors.recap?.includes(dorm));
    if (floor === null || !dorms.includes(floor.dorm)) {
      return {
        mayRecap,
        kind: "floors",
        activity,
        dorms,
        floor: null,
        mayReport: false,
      };
    }
    const sight = floors.sight ?? NO_SIGHT;
    const panel = await readFloorPanel(
      db,
      activity,
      floor,
      day,
      now,
      sight,
      religions,
    );
    // A report is for staff who may fill any floor, of a floor they fill.
    const mayReport = fillsAll && floors.dorms.includes(floor.dorm);
    return {
      kind: "floors",
      activity,
      dorms,
      floor: panel,
      mayReport,
      mayRecap,
    };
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
