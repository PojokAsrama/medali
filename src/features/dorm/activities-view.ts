import type { SQL } from "drizzle-orm";
import { forbidden } from "next/navigation";
import type { CampusMoment } from "@/academic-periods/campus-clock";
import { may, officerGroupsOf, worshipReachOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import type { CommanderDorm, FloorCommander } from "@/dorms/floor-commanders";
import type { ActivitiesParams } from "./activities-address";
import type { ResidentGroup } from "./activity-audience";
import { listOneOffs, listRoutines, type OneOffPage } from "./activity-lists";
import type { ActivityRow } from "./activity-row";
import { type WeekDay, weekOf } from "./activity-week";
import type { DayAttendance } from "./announced-attendance";
import { readCommanderDormsReached } from "./commander-dorms";
import { readFloorCommanders } from "./commander-rooms";
import { loadCountPanel } from "./count-panel-view";
import type { CountPanelView } from "./count-view";
import { readDailyActivities, readWeekActivities } from "./daily-activities";
import { readDayAttendance } from "./day-attendance";
import { type GuardPerson, readGuard } from "./dorm-guards";
import type { FloorSwitch } from "./floor-switch-words";
import { readFloorSwitches } from "./floor-switches";
import {
  type MealOfficerPanelView,
  readMealOfficerPanel,
} from "./meal-officer-view";
import { readReasonSight } from "./reason-sight";
import { countResidentGroups } from "./resident-counts";
import { mayUploadSchedule } from "./schedule-file-check";
import { readScheduleUploads, type ScheduleUploads } from "./schedule-uploads";
import {
  type OfficerPanelView,
  readOfficerPanel,
} from "./worship-officer-view";

/** What the list that is open shows. Only that list is read. */
export type ActivitiesView =
  | {
      view: "harian";
      day: string;
      activities: ActivityRow[];
      /** The residents the account may see, in groups, for Peserta. */
      groups: ResidentGroup[];
      /**
       * "Penghitungan kehadiran", for an account that may count or fill
       * any floor, on a day with such activities; null otherwise.
       */
      count: CountPanelView | null;
      /**
       * The activities "Penghitungan kehadiran" offers: all of the day to
       * an account that may count, else those filled by floor.
       */
      countable: ActivityRow[];
      /**
       * The announced counts of the day, for an account that may see the
       * attendance; null otherwise.
       */
      attendance: DayAttendance | null;
    }
  | {
      view: "mingguan";
      /** A day of the week shown. */
      day: string;
      week: WeekDay[];
    }
  | {
      view: "rutin";
      routines: ActivityRow[];
      /**
       * "Riwayat unggahan jadwal", for an account that may upload a
       * schedule file; null otherwise.
       */
      uploads: ScheduleUploads | null;
    }
  | { view: "nonrutin"; list: OneOffPage }
  | {
      view: "komandan";
      day: string;
      /** The commander room of each floor on the day. */
      floors: FloorCommander[];
      /** The dorms whose commander rooms the account may change that day. */
      changeable: readonly CommanderDorm[];
      /** The switch of each floor ever changed; null for an account that may not turn floors on. */
      switches: FloorSwitch[] | null;
      /** The Jaga asrama of the day; null for an account that may not appoint. */
      guard: { person: GuardPerson | null } | null;
    }
  | { view: "petugas"; officers: OfficerPanelView }
  | { view: "konsumsi"; officers: MealOfficerPanelView };

/** Who reads the screen, and when. */
export interface Reader {
  /** The account that reads, whose roles and own room decide what it may change. */
  actor: Pick<Account, "roles" | "studentId">;
  /** The students the account may see; the Peserta are counted among them. */
  visible: SQL;
  /** Whether the account may count the attendance. */
  mayCount: boolean;
  /** Whether the account may fill the attendance of floors, of worship or of other activities. */
  mayFillFloors: boolean;
  /**
   * The students whose attendance the account may see, or null for an
   * account that may not see the attendance.
   */
  attendanceVisible: SQL | null;
  /** The moment on campus the screen is read at. */
  now: CampusMoment;
}

function countableOf(
  activities: ActivityRow[],
  reader: Pick<Reader, "mayCount" | "mayFillFloors">,
): ActivityRow[] {
  if (reader.mayCount) return activities;
  if (!reader.mayFillFloors) return [];
  return activities.filter((activity) => activity.byFloorCommanders);
}

/**
 * The floor picked, and the dorms whose floors the account may fill on
 * the day: of worship activities, and of the others.
 */
async function fillableFloors(
  db: Database,
  reader: Reader,
  params: ActivitiesParams,
) {
  const { actor } = reader;
  const { day } = params;
  const [dorms, worshipDorms, meal, sight, recap] = await Promise.all([
    readCommanderDormsReached(db, actor, "fill_any_floor", day),
    readCommanderDormsReached(db, actor, "fill_worship_attendance", day),
    readCommanderDormsReached(db, actor, "fill_meal_attendance", day),
    readReasonSight(db, actor, day),
    readCommanderDormsReached(db, actor, "report_all_floors", day),
  ]);
  const worship = {
    dorms: worshipDorms,
    religions: worshipReachOf(actor.roles),
  };
  return { floor: params.floor, dorms, worship, meal, sight, recap };
}

/**
 * Reads the list the address asks for: one day of Jadwal harian, its week, every
 * repeating activity, one page of the one-off ones, or the commander
 * rooms of one day. Whether the account may open the list is decided
 * before. Jadwal harian of
 * an account that may count holds "Penghitungan kehadiran" too.
 */
export async function loadActivitiesView(
  db: Database,
  params: ActivitiesParams,
  reader: Reader,
): Promise<ActivitiesView> {
  if (params.view === "mingguan") {
    const rows = await readWeekActivities(db, params.day);
    return {
      view: "mingguan",
      day: params.day,
      week: weekOf(rows, params.day),
    };
  }
  if (params.view === "rutin") {
    const [routines, uploads] = await Promise.all([
      listRoutines(db),
      mayUploadSchedule(reader.actor)
        ? readScheduleUploads(db, params.page)
        : null,
    ]);
    return { view: "rutin", routines, uploads };
  }
  if (params.view === "nonrutin") {
    return { view: "nonrutin", list: await listOneOffs(db, params.page) };
  }
  if (params.view === "petugas") {
    // Opened only for an account that manages a group.
    const groups = officerGroupsOf(reader.actor.roles);
    const group = groups.find((each) => each === params.group) ?? groups[0];
    if (group === undefined) forbidden();
    const officers = await readOfficerPanel(db, group, groups, params.day);
    return { view: "petugas", officers };
  }
  if (params.view === "konsumsi") {
    if (!may(reader.actor.roles, "manage_meal_officers")) forbidden();
    const officers = await readMealOfficerPanel(db, params.day);
    return { view: "konsumsi", officers };
  }
  if (params.view === "komandan") {
    const [floors, changeable, switches, guard] = await Promise.all([
      readFloorCommanders(db, params.day),
      readCommanderDormsReached(
        db,
        reader.actor,
        "change_floor_commanders",
        params.day,
      ),
      may(reader.actor.roles, "open_floor_attendance")
        ? readFloorSwitches(db)
        : null,
      may(reader.actor.roles, "appoint_dorm_guard")
        ? readGuard(db, params.day).then((person) => ({ person }))
        : null,
    ]);
    const day = params.day;
    return { view: "komandan", day, floors, changeable, switches, guard };
  }
  const { attendanceVisible } = reader;
  const [activities, groups, attendance] = await Promise.all([
    readDailyActivities(db, params.day),
    countResidentGroups(db, reader.visible),
    attendanceVisible === null
      ? null
      : readReasonSight(db, reader.actor, params.day).then((sight) =>
          readDayAttendance(db, params.day, attendanceVisible, sight),
        ),
  ]);
  const countable = countableOf(activities, reader);
  const floors = reader.mayFillFloors
    ? await fillableFloors(db, reader, params)
    : null;
  const count =
    reader.mayCount || reader.mayFillFloors
      ? await loadCountPanel(
          db,
          countable,
          params.day,
          params.counted,
          reader.now,
          floors,
        )
      : null;
  const { day } = params;
  return {
    view: "harian",
    day,
    activities,
    groups,
    count,
    countable,
    attendance,
  };
}
