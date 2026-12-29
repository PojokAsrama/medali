import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { may, mayWhereFloorIsOpen } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { brokeUniqueRule } from "@/db/unique-violation";
import {
  type CommandedFloor,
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
import { NOT_A_PARTICIPANT, NOT_HELD_THAT_DAY } from "./count-messages";
import { readParticipants } from "./count-participants";
import { lockActivity, readStoredCount, type StoredCount } from "./count-store";
import { hasStarted, NOT_COUNTED_YET, type Participant } from "./count-view";
import { readActivityOn } from "./daily-activities";
import {
  choicesSent,
  type FloorAttendanceInput,
} from "./floor-attendance-input";
import {
  FLOOR_CHANGED,
  FLOOR_CLOSED,
  FLOOR_NOT_STARTED,
  GHUSL_USED_UP,
  NOT_BY_COMMANDERS,
  NOT_FLOOR_COMMANDER,
  NOT_ITS_DAY,
  NOT_MEAL_FILLER,
  NOT_WORSHIP_FILLER,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import {
  readGhuslUsed,
  readKeptFloor,
  waitForOtherGhuslWrites,
  writeFloor,
} from "./floor-attendance-store";
import { floorMarks, floorResidents } from "./floor-attendance-view";
import {
  type AllowedReasons,
  choicesFor,
  type FloorChoice,
  type FloorChoices,
  fillsHaidOnly,
  GHUSL_MONTHLY_LIMIT,
  isExcused,
  type KeptChoice,
  type KeptChoices,
  seesFloor,
} from "./floor-choices";
import { isFloorOpen } from "./floor-switches";
import { isMealDutyFloor } from "./meal-reach";
import { readReasonSight } from "./reason-sight";
import { readWorshipFill } from "./worship-reach";

type Commander = Pick<Account, "id" | "roles" | "studentId">;

/** The database's rules of one count a day, and of one save of a floor in it. */
const ONE_COUNT_RULE = "dorm_attendance_counts_one_per_activity_and_day";
const ONE_FLOOR_RULE = "dorm_floor_attendances_count_id_dorm_floor_pk";

function sameFloor(a: CommandedFloor | null, b: CommandedFloor): boolean {
  return a !== null && a.dorm === b.dorm && a.floor === b.floor;
}

/**
 * Why the actor may not fill this floor of the activity on the day, or
 * null when it may: a floor with floor commanders only. One that BAM -
 * Kerohanian fills is for those who may fill the worship attendance, and
 * for the officer on duty.
 * Any other is for those who may fill every floor of the dorm, and for
 * the commander of the floor.
 */
async function wrongFiller(
  tx: Database,
  actor: Commander,
  activity: ActivityRow,
  floor: CommandedFloor,
  day: string,
): Promise<Parsed<never> | null> {
  if (commanderFloorOf(floor) === null) return NOT_FLOOR_COMMANDER;
  if (isFilledByKerohanian(activity)) {
    const { religions } = await readWorshipFill(tx, actor, floor, day);
    const fillsNobody = religions !== "every_religion" && !religions.length;
    return fillsNobody ? NOT_WORSHIP_FILLER : null;
  }
  if (isFilledByKonsumsi(activity)) {
    const meal = await readCommanderDormsReached(
      tx,
      actor,
      "fill_meal_attendance",
      day,
    );
    if (meal.includes(floor.dorm)) return null;
    const isOnDuty = await isMealDutyFloor(tx, actor, floor, day);
    return isOnDuty ? null : NOT_MEAL_FILLER;
  }
  const dorms = await readCommanderDormsReached(
    tx,
    actor,
    "fill_any_floor",
    day,
  );
  if (dorms.includes(floor.dorm)) return null;
  const commanded = await readCommandedFloor(tx, actor, day);
  if (sameFloor(commanded, floor)) return null;
  // Said apart: a commander whose floor was turned off is still its commander.
  const isClosed =
    mayWhereFloorIsOpen(actor.roles, "fill_floor_attendance") &&
    !may(actor.roles, "fill_floor_attendance") &&
    !(await isFloorOpen(tx, floor, day));
  return isClosed ? FLOOR_CLOSED : NOT_FLOOR_COMMANDER;
}

/** Where a floor save happens, and what the floor kept before it. */
interface SaveContext {
  activity: AllowedReasons;
  day: string;
  kept: StoredCount | null;
  /** Whether the actor sees Haid and Mandi wajib on this floor. */
  seesReasons: boolean;
}

/**
 * The choice a resident is kept with, or null when it may not be: Izin
 * keeps a kept Haid or Mandi wajib as it is, and Haid or Mandi wajib
 * needs an actor who sees them on the floor, the activity's box and a
 * resident of its dorm.
 */
function keptChoiceOf(
  resident: Participant,
  choice: FloorChoice,
  context: SaveContext,
): KeptChoice | null {
  if (choice === "excused") {
    const reason = context.kept?.marks[resident.id]?.reason;
    return reason !== undefined && isExcused(reason) ? reason : null;
  }
  if (!isExcused(choice)) return choice;
  if (!context.seesReasons) return null;
  const offered = choicesFor(resident.dorm, context.activity, true);
  return offered.includes(choice) ? choice : null;
}

/**
 * The choices to keep, or why they are refused: one that may not be
 * kept, or a new Mandi wajib of a resident who had it twice this month
 * in other counts.
 */
async function keptChoicesOf(
  tx: Database,
  residents: Participant[],
  choices: FloorChoices,
  context: SaveContext,
): Promise<Parsed<KeptChoices>> {
  const kept: KeptChoices = {};
  const ghuslIds: string[] = [];
  for (const resident of residents) {
    const choice = choices[resident.id];
    if (choice === undefined) continue;
    const keptChoice = keptChoiceOf(resident, choice, context);
    if (keptChoice === null) return REASON_NOT_ALLOWED;
    if (choice === "ghusl") ghuslIds.push(resident.id);
    kept[resident.id] = keptChoice;
  }
  const countId = context.kept?.id ?? null;
  await waitForOtherGhuslWrites(tx, ghuslIds, context.day);
  const used = await readGhuslUsed(tx, ghuslIds, context.day, countId);
  const isUsedUp = ghuslIds.some(
    (id) => (used.get(id) ?? 0) >= GHUSL_MONTHLY_LIMIT,
  );
  return isUsedUp ? GHUSL_USED_UP : { ok: true, value: kept };
}

async function saveIn(
  tx: Database,
  actor: Commander,
  sent: FloorAttendanceInput,
  moment: Date,
): Promise<Parsed<number>> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  // Before whose floor it is: the commander room of another day may differ.
  if (sent.day !== now.day) return NOT_ITS_DAY;
  if (!(await lockActivity(tx, sent.activityId))) return NOT_HELD_THAT_DAY;
  const held = await readActivityOn(tx, sent.activityId, sent.day);
  if (held === null) return NOT_HELD_THAT_DAY;
  if (!held.byFloorCommanders) return NOT_BY_COMMANDERS;
  const wrong = await wrongFiller(tx, actor, held, sent.floor, now.day);
  if (wrong !== null) return wrong;
  if (!hasStarted({ ...held, day: sent.day }, now)) return FLOOR_NOT_STARTED;

  const keptCount = await readStoredCount(tx, sent.activityId, sent.day);
  const keptFloor = await readKeptFloor(tx, keptCount?.id ?? null, sent.floor);
  if ((keptFloor?.version ?? NOT_COUNTED_YET) !== sent.version) {
    return FLOOR_CHANGED;
  }
  const isWorship = isFilledByKerohanian(held);
  const fill = isWorship
    ? await readWorshipFill(tx, actor, sent.floor, sent.day)
    : null;
  const participants = await readParticipants(
    tx,
    held,
    sent.day,
    fill?.religions ?? "every_religion",
  );
  const residents = floorResidents(participants, sent.floor);
  // A group without residents there announces nothing for the others.
  if (isWorship && residents.length === 0) return NOT_A_PARTICIPANT;
  const ids = new Set(residents.map((resident) => resident.id));
  const choices = choicesSent(sent);
  if (!Object.keys(choices).every((id) => ids.has(id))) {
    return NOT_A_PARTICIPANT;
  }

  const sight = await readReasonSight(tx, actor, sent.day);
  const isMeal = isFilledByKonsumsi(held);
  const haidOnly = fill !== null && fillsHaidOnly(fill.religions);
  const kept = await keptChoicesOf(tx, residents, choices, {
    activity: {
      allowsMenstruation: !isMeal && held.allowsMenstruation,
      allowsGhusl: !isMeal && !haidOnly && held.allowsGhusl,
    },
    day: sent.day,
    kept: keptCount,
    seesReasons:
      !isMeal &&
      (haidOnly ||
        seesFloor(sight, sent.floor) ||
        (fill?.dutySeesReasons ?? false)),
  });
  if (!kept.ok) return kept;

  const marks = floorMarks(residents, kept.value);
  const save = { ...sent, marks };
  const version = await writeFloor(tx, actor.id, save, keptCount, keptFloor);
  return { ok: true, value: version };
}

/** Whether the actor's roles let it fill a floor at all. */
function mayFillAnyWay(actor: Pick<Account, "roles">): boolean {
  return (
    mayWhereFloorIsOpen(actor.roles, "fill_floor_attendance") ||
    may(actor.roles, "fill_any_floor") ||
    may(actor.roles, "fill_worship_attendance") ||
    may(actor.roles, "fill_meal_attendance") ||
    may(actor.roles, "fill_meal_duty") ||
    may(actor.roles, "fill_worship_duty")
  );
}

/**
 * "Simpan" of "Presensi lantai": keeps the attendance of a floor at an
 * activity whose attendance is counted by floor, as the work of the actor,
 * announced at once. Those chosen Hadir are Hadir, those chosen Telat are
 * Hadir with the reason Telat, those chosen Haid or Mandi wajib Izin with
 * that reason, those chosen Izin as they were kept, and every other
 * participant who lives on the floor Tidak hadir. An activity of Kategori
 * Ibadah is filled by the officer on duty, on the floors of the duty, and
 * by those who may fill the worship attendance, on
 * any floor with floor commanders, and each for the residents of its own
 * religions: the marks of the others stay as they are. Any other one is
 * filled by staff who may fill any floor, by the same rules; BAM - Kordum
 * any one of the dorm they live in on the day; and the one who lives in
 * the commander room of that floor of that dorm on the day. Refused for
 * any other account; for an activity that does not take place that day or
 * whose attendance BAM counts; on any day but the activity's, or before it
 * starts; for a form opened on another save of the floor than the one kept
 * now; for a choice of someone the actor does not fill on the floor; for
 * Haid or Mandi wajib the activity or the resident's dorm does not allow,
 * or from an actor who may not see them on that floor, BAM - BPHK among
 * them; for Izin of one not kept with Haid or Mandi wajib; and for Mandi
 * wajib of a resident who had it twice this month already. Two saves of
 * one activity at once are taken one after the other. Gives the version of
 * the floor kept now.
 */
export async function saveFloorAttendance(
  db: Database,
  actor: Commander,
  input: FloorAttendanceInput,
  moment: Date = new Date(),
): Promise<Parsed<number>> {
  if (!mayFillAnyWay(actor)) return NOT_FLOOR_COMMANDER;
  try {
    return await db.transaction((tx) => saveIn(tx, actor, input, moment));
  } catch (error) {
    if (brokeUniqueRule(error, ONE_COUNT_RULE)) return FLOOR_CHANGED;
    if (brokeUniqueRule(error, ONE_FLOOR_RULE)) return FLOOR_CHANGED;
    throw error;
  }
}
