import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { dormReachForAction, worshipReachOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import {
  COMMANDER_FLOORS,
  type CommandedFloor,
  type CommanderDorm,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import {
  type ActivityRow,
  isFilledByKerohanian,
  isFilledByKonsumsi,
} from "./activity-row";
import { readCommandedFloor } from "./commanded-floor";
import { readCommanderDormsReached } from "./commander-dorms";
import { readParticipants } from "./count-participants";
import { readStoredCount, type StoredCount } from "./count-store";
import { hasStarted, type Participant } from "./count-view";
import { readActivityOn } from "./daily-activities";
import { readKeptFloor } from "./floor-attendance-store";
import {
  choicesIn,
  floorResidents,
  isWholeFloorKept,
} from "./floor-attendance-view";
import {
  floorReportText,
  type LeaveReasons,
  type RecapDorm,
  type ReportedFloor,
  type ReportMaker,
  recapReportText,
} from "./floor-report";
import { SICK_LEAVE } from "./leave-reach";
import { readApprovedLeaves, spanOfHeld } from "./leave-store";

export type Reporter = Pick<Account, "name" | "roles" | "studentId">;

export const NO_REPORT = "Anda tidak dapat membuat laporan lantai ini.";
export const NO_ACTIVITY = "Kegiatan ini tidak dilaporkan hari ini.";
export const FLOOR_NOT_FILLED = "Lantai ini belum diisi.";

function fillsEveryReligion(reporter: Reporter): boolean {
  return worshipReachOf(reporter.roles) === "every_religion";
}

/**
 * Whether the reporter may make the report of a floor: one it may fill,
 * as staff who may fill any floor or as its commander. A worship activity
 * is reported only by staff who may fill it for every religion, as the
 * report names the whole floor.
 */
async function mayReportFloor(
  db: Database,
  reporter: Reporter,
  activity: ActivityRow,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  const dorms = await readCommanderDormsReached(
    db,
    reporter,
    "fill_any_floor",
    day,
  );
  const fillsAny = dorms.includes(floor.dorm);
  if (isFilledByKerohanian(activity)) {
    return fillsAny && fillsEveryReligion(reporter);
  }
  if (fillsAny) return true;
  // A commander no longer fills a meal, so does not report it either.
  if (isFilledByKonsumsi(activity)) return false;
  const own = await readCommandedFloor(db, reporter, day);
  return own !== null && own.dorm === floor.dorm && own.floor === floor.floor;
}

/** The activity as held today, once it has started; null for any other. */
export async function readReportedActivity(
  db: Database,
  activityId: string,
  moment: Date,
) {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const held = await readActivityOn(db, activityId, now.day);
  if (held === null || !held.byFloorCommanders) return null;
  const activity = { ...held, day: now.day };
  return hasStarted(activity, now) ? activity : null;
}

/** The dorm whose Koordinator Umum the reporter is, for BAM - Kordum. */
export function coordinatorDorm(
  reporter: Reporter,
  reached: readonly CommanderDorm[],
): CommanderDorm | null {
  const reach = dormReachForAction(reporter.roles, "fill_any_floor");
  return reach === "own_dorm" ? (reached[0] ?? null) : null;
}

/** A floor as the count keeps it, or null while someone on it is not filled. */
export async function readReportedFloor(
  db: Database,
  stored: StoredCount | null,
  participants: Participant[],
  floor: CommandedFloor,
): Promise<ReportedFloor | null> {
  const kept = await readKeptFloor(db, stored?.id ?? null, floor);
  if (kept === null) return null;
  const residents = floorResidents(participants, floor);
  const choices = choicesIn(stored?.marks ?? {}, residents);
  return isWholeFloorKept(residents, choices) ? { residents, choices } : null;
}

async function readLeaveReasons(
  db: Database,
  held: { day: string; startTime: string; endTime: string },
): Promise<LeaveReasons> {
  const span = spanOfHeld(held);
  const [all, sick] = await Promise.all([
    readApprovedLeaves(db, span),
    readApprovedLeaves(db, span, SICK_LEAVE),
  ]);
  const reasons = new Map<string, "sick" | "leave">();
  for (const { studentId } of all) reasons.set(studentId, "leave");
  for (const { studentId } of sick) reasons.set(studentId, "sick");
  return reasons;
}

/**
 * The text of "Laporan" of one floor at today's activity, from what is
 * saved, or why there is none.
 */
export async function readFloorReport(
  db: Database,
  reporter: Reporter,
  activityId: string,
  floor: CommandedFloor,
  moment: Date = new Date(),
): Promise<Parsed<string>> {
  const refused = { ok: false, error: NO_REPORT } as const;
  if (commanderFloorOf(floor) === null) return refused;
  const activity = await readReportedActivity(db, activityId, moment);
  if (activity === null) return { ok: false, error: NO_ACTIVITY };
  const { day } = activity;
  if (!(await mayReportFloor(db, reporter, activity, floor, day))) {
    return refused;
  }
  const stored = await readStoredCount(db, activityId, day);
  const participants = await readParticipants(db, activity, day);
  const reported = await readReportedFloor(db, stored, participants, floor);
  if (reported === null || reported.residents.length === 0) {
    return { ok: false, error: FLOOR_NOT_FILLED };
  }
  const dorms = await readCommanderDormsReached(
    db,
    reporter,
    "fill_any_floor",
    day,
  );
  const maker: ReportMaker = {
    name: reporter.name,
    coordinatorOf: coordinatorDorm(reporter, dorms),
    moment,
  };
  const leaves = await readLeaveReasons(db, activity);
  const text = floorReportText(
    activity.name,
    maker,
    floor.floor,
    reported,
    leaves,
  );
  return { ok: true, value: text };
}

async function readRecapDorm(
  db: Database,
  stored: StoredCount | null,
  participants: Participant[],
  dorm: CommanderDorm,
): Promise<RecapDorm> {
  const floors: RecapDorm["floors"] = [];
  for (const floor of COMMANDER_FLOORS) {
    const where = { dorm, floor };
    // A floor nobody of the activity lives on has nothing to fill.
    if (floorResidents(participants, where).length === 0) continue;
    const reported = await readReportedFloor(db, stored, participants, where);
    floors.push({ floor, reported });
  }
  return { dorm, floors };
}

/**
 * The text of "Laporan akumulasi" at today's activity: every floor of the
 * dorms "report_all_floors" reaches, or why there is none. A worship
 * activity is reported only by staff who may fill it.
 */
export async function readRecapReport(
  db: Database,
  reporter: Reporter,
  activityId: string,
  moment: Date = new Date(),
): Promise<Parsed<string>> {
  const activity = await readReportedActivity(db, activityId, moment);
  if (activity === null) return { ok: false, error: NO_ACTIVITY };
  const { day } = activity;
  const dorms = await readCommanderDormsReached(
    db,
    reporter,
    "report_all_floors",
    day,
  );
  const isBarred =
    isFilledByKerohanian(activity) && !fillsEveryReligion(reporter);
  if (dorms.length === 0 || isBarred) return { ok: false, error: NO_REPORT };
  const stored = await readStoredCount(db, activityId, day);
  const participants = await readParticipants(db, activity, day);
  const recap: RecapDorm[] = [];
  for (const dorm of dorms) {
    recap.push(await readRecapDorm(db, stored, participants, dorm));
  }
  const maker: ReportMaker = {
    name: reporter.name,
    coordinatorOf: coordinatorDorm(reporter, dorms),
    moment,
  };
  return { ok: true, value: recapReportText(activity.name, maker, recap) };
}
