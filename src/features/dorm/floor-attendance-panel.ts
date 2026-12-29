import { type CampusMoment, campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import type { ReligionReach } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import type { CommandedFloor } from "@/dorms/floor-commanders";
import { heldOn } from "./activity-days";
import {
  type ActivityRow,
  isFilledByCommanders,
  isFilledByKerohanian,
  isFilledByKonsumsi,
} from "./activity-row";
import { readCommandedFloor } from "./commanded-floor";
import { readParticipants } from "./count-participants";
import { readStoredCount } from "./count-store";
import { hasStarted, type Participant } from "./count-view";
import { readDailyActivities } from "./daily-activities";
import { readGhuslUsed, readKeptFloor } from "./floor-attendance-store";
import {
  choicesIn,
  type FloorPanelView,
  floorResidents,
} from "./floor-attendance-view";
import {
  type FloorChoices,
  fillsHaidOnly,
  GHUSL_MONTHLY_LIMIT,
  type KeptChoices,
  NO_SIGHT,
  type ReasonSight,
  seesFloor,
  shownChoice,
} from "./floor-choices";
import { readReasonSight } from "./reason-sight";

/**
 * The kept choices as an account is shown them: Izin for a reason it may
 * not see, Mandi wajib among them for one that chooses Haid only.
 */
function shownChoices(
  choices: KeptChoices,
  sees: boolean,
  haidOnly: boolean,
): FloorChoices {
  const shown: FloorChoices = {};
  for (const [id, choice] of Object.entries(choices)) {
    const isHidden = haidOnly && choice === "ghusl";
    shown[id] = shownChoice(choice, sees && !isHidden);
  }
  return shown;
}

/**
 * Those of the residents who had Mandi wajib up to the limit this month
 * in other counts. None for an account that may not see the reasons of
 * the floor: who used it up tells why they were away.
 */
async function readGhuslUsedUp(
  db: Database,
  activity: ActivityRow,
  residents: Participant[],
  day: string,
  countId: string | null,
  seesReasons: boolean,
): Promise<string[]> {
  if (!seesReasons || !activity.allowsGhusl) return [];
  const ids = residents.map((resident) => resident.id);
  const used = await readGhuslUsed(db, ids, day, countId);
  return ids.filter((id) => (used.get(id) ?? 0) >= GHUSL_MONTHLY_LIMIT);
}

const NO_REASON_BOXES = { allowsMenstruation: false, allowsGhusl: false };

async function panelOf(
  db: Database,
  activity: ActivityRow,
  floor: CommandedFloor,
  residents: Participant[],
  day: string,
  sight: ReasonSight,
  haidOnly = false,
): Promise<FloorPanelView> {
  const stored = await readStoredCount(db, activity.id, day);
  const kept = await readKeptFloor(db, stored?.id ?? null, floor);
  const seesReasons = haidOnly || seesFloor(sight, floor);
  // A floor not filled yet starts with everybody Tidak hadir.
  const choices =
    kept === null
      ? {}
      : shownChoices(
          choicesIn(stored?.marks ?? {}, residents),
          seesReasons,
          haidOnly,
        );
  const countId = stored?.id ?? null;
  const ghuslUsedUp = await readGhuslUsedUp(
    db,
    activity,
    residents,
    day,
    countId,
    seesReasons,
  );
  return {
    kind: "open",
    activity,
    floor,
    day,
    residents,
    choices,
    seesReasons,
    ghuslUsedUp,
    kept,
  };
}

/**
 * "Presensi lantai" of one floor at one activity on `day`, as it is
 * filled in "Penghitungan kehadiran": by the same rules of the date and
 * the start time as a commander's, with only the residents of the
 * religions the account fills.
 */
export async function readFloorPanel(
  db: Database,
  activity: ActivityRow,
  floor: CommandedFloor,
  day: string,
  now: CampusMoment,
  sight: ReasonSight,
  religions: ReligionReach,
): Promise<FloorPanelView> {
  if (day !== now.day) return { kind: "not_its_day", activity, floor };
  if (!hasStarted({ ...activity, day }, now)) {
    return { kind: "not_started", activity, floor };
  }
  const participants = await readParticipants(db, activity, day, religions);
  const residents = floorResidents(participants, floor);
  const haidOnly = isFilledByKerohanian(activity) && fillsHaidOnly(religions);
  // A meal has no Haid or Mandi wajib, and tells nobody of a kept one.
  if (isFilledByKonsumsi(activity)) {
    const meal = { ...activity, ...NO_REASON_BOXES };
    return panelOf(db, meal, floor, residents, day, NO_SIGHT);
  }
  const offered = haidOnly ? { ...activity, allowsGhusl: false } : activity;
  return panelOf(db, offered, floor, residents, day, sight, haidOnly);
}

/**
 * "Presensi lantai" for a floor commander: one for each of today's
 * activities whose attendance the floor commanders count, those BAM -
 * Kerohanian and BAM - Konsumsi fill left out, with its participants who live on their own
 * floor once it has started. None for an account that commands no floor
 * today.
 */
export async function readFloorPanels(
  db: Database,
  account: Pick<Account, "roles" | "studentId">,
  moment: Date,
): Promise<FloorPanelView[]> {
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const floor = await readCommandedFloor(db, account, now.day);
  if (floor === null) return [];
  const today = await readDailyActivities(db, now.day);
  const activities = today.filter(isFilledByCommanders);
  if (activities.length === 0) return [];
  const sight = await readReasonSight(db, account, now.day);

  const panels: FloorPanelView[] = [];
  for (const row of activities) {
    const activity = heldOn(row, now.day);
    if (!hasStarted({ ...activity, day: now.day }, now)) {
      panels.push({ kind: "not_started", activity, floor });
      continue;
    }
    // Each activity has its own Agama peserta and Prodi peserta.
    const participants = await readParticipants(db, activity, now.day);
    const residents = floorResidents(participants, floor);
    panels.push(await panelOf(db, activity, floor, residents, now.day, sight));
  }
  return panels;
}
