import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { brokeUniqueRule } from "@/db/unique-violation";
import {
  type CommandedFloor,
  commanderFloorOf,
} from "@/dorms/floor-commanders";
import type { Parsed } from "@/parsed";
import { readCommandedFloor } from "./commanded-floor";
import { readCommanderDormsReached } from "./commander-dorms";
import { NOT_A_PARTICIPANT, NOT_HELD_THAT_DAY } from "./count-messages";
import { readParticipants } from "./count-participants";
import { lockActivity, readStoredCount } from "./count-store";
import { hasStarted, NOT_COUNTED_YET, type Participant } from "./count-view";
import { readActivityOn } from "./daily-activities";
import {
  choicesSent,
  type FloorAttendanceInput,
} from "./floor-attendance-input";
import {
  FLOOR_CHANGED,
  FLOOR_NOT_STARTED,
  GHUSL_USED_UP,
  NOT_BY_COMMANDERS,
  NOT_FLOOR_COMMANDER,
  NOT_ITS_DAY,
  REASON_NOT_ALLOWED,
} from "./floor-attendance-messages";
import {
  readGhuslUsed,
  readKeptFloor,
  writeFloor,
} from "./floor-attendance-store";
import { floorMarks, floorResidents } from "./floor-attendance-view";
import {
  type AllowedReasons,
  choicesFor,
  type FloorChoices,
  GHUSL_MONTHLY_LIMIT,
  isExcused,
} from "./floor-choices";

type Commander = Pick<Account, "id" | "roles" | "studentId">;

/** The database's rules of one count a day, and of one save of a floor in it. */
const ONE_COUNT_RULE = "dorm_attendance_counts_one_per_activity_and_day";
const ONE_FLOOR_RULE = "dorm_floor_attendances_count_id_dorm_floor_pk";

function sameFloor(a: CommandedFloor | null, b: CommandedFloor): boolean {
  return a !== null && a.dorm === b.dorm && a.floor === b.floor;
}

/**
 * Whether the actor may fill this floor on the day: a floor with floor
 * commanders only, any of those of the dorms it may fill every floor of,
 * or the one it commands.
 */
async function mayFill(
  tx: Database,
  actor: Commander,
  floor: CommandedFloor,
  day: string,
): Promise<boolean> {
  if (commanderFloorOf(floor) === null) return false;
  const dorms = await readCommanderDormsReached(
    tx,
    actor,
    "fill_any_floor",
    day,
  );
  if (dorms.includes(floor.dorm)) return true;
  return sameFloor(await readCommandedFloor(tx, actor, day), floor);
}

/**
 * Why the Haid and Mandi wajib chosen may not be kept, or null when they
 * may: each needs the activity's box and a resident of its dorm, and
 * Mandi wajib a resident who has not used up the month's limit in other
 * counts.
 */
async function wrongReasons(
  tx: Database,
  residents: Participant[],
  choices: FloorChoices,
  held: AllowedReasons & { day: string; countId: string | null },
): Promise<Parsed<never> | null> {
  const ghuslIds: string[] = [];
  for (const resident of residents) {
    const choice = choices[resident.id];
    if (!isExcused(choice) || choice === undefined) continue;
    if (!choicesFor(resident.dorm, held, true).includes(choice)) {
      return REASON_NOT_ALLOWED;
    }
    if (choice === "ghusl") ghuslIds.push(resident.id);
  }
  const used = await readGhuslUsed(tx, ghuslIds, held.day, held.countId);
  const isUsedUp = ghuslIds.some(
    (id) => (used.get(id) ?? 0) >= GHUSL_MONTHLY_LIMIT,
  );
  return isUsedUp ? GHUSL_USED_UP : null;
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
  if (!(await mayFill(tx, actor, sent.floor, now.day))) {
    return NOT_FLOOR_COMMANDER;
  }
  if (!(await lockActivity(tx, sent.activityId))) return NOT_HELD_THAT_DAY;
  const held = await readActivityOn(tx, sent.activityId, sent.day);
  if (held === null) return NOT_HELD_THAT_DAY;
  if (!held.byFloorCommanders) return NOT_BY_COMMANDERS;
  if (!hasStarted({ ...held, day: sent.day }, now)) return FLOOR_NOT_STARTED;

  const keptCount = await readStoredCount(tx, sent.activityId, sent.day);
  const keptFloor = await readKeptFloor(tx, keptCount?.id ?? null, sent.floor);
  if ((keptFloor?.version ?? NOT_COUNTED_YET) !== sent.version) {
    return FLOOR_CHANGED;
  }
  const participants = await readParticipants(tx, held, sent.day);
  const residents = floorResidents(participants, sent.floor);
  const ids = new Set(residents.map((resident) => resident.id));
  const choices = choicesSent(sent);
  if (!Object.keys(choices).every((id) => ids.has(id))) {
    return NOT_A_PARTICIPANT;
  }

  const where = { day: sent.day, countId: keptCount?.id ?? null };
  const wrong = await wrongReasons(tx, residents, choices, {
    ...held,
    ...where,
  });
  if (wrong !== null) return wrong;

  const marks = floorMarks(residents, choices);
  const save = { ...sent, marks };
  const version = await writeFloor(tx, actor.id, save, keptCount, keptFloor);
  return { ok: true, value: version };
}

/** Whether the actor's roles let it fill a floor at all. */
function mayFillAnyWay(actor: Pick<Account, "roles">): boolean {
  return (
    may(actor.roles, "fill_floor_attendance") ||
    may(actor.roles, "fill_any_floor")
  );
}

/**
 * "Simpan" of "Presensi lantai": keeps the attendance of a floor at an
 * activity whose attendance the floor commanders count, as the work of
 * the actor, announced at once. Those chosen Hadir are Hadir, those chosen
 * Telat are Hadir with the reason Telat, those chosen Haid or Mandi wajib
 * Izin with that reason, and every other
 * participant who lives on the floor Tidak hadir. Staff who may fill any floor
 * fill any one by the same rules; BAM - Kordum any one of the dorm they
 * live in on the day. Refused for any other account that
 * does not live in the commander room of that floor of that dorm on the
 * day, the other BAM roles among them; for an activity that does not
 * take place that day or whose attendance BAM counts; on any day but the activity's, or before it
 * starts; for a form opened on another save of the floor than the one
 * kept now; for a choice of someone who does not live on the floor; for
 * Haid or Mandi wajib the activity or the resident's dorm does not allow;
 * and for Mandi wajib of a resident who had it twice this month already.
 * Two saves of one activity at once are taken one after the other.
 * Gives the version of the floor kept now.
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
