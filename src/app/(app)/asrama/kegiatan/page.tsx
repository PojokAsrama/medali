import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { hasPausedActions, may, rowLimitForAction } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { openPage } from "@/auth/open-page";
import { visibleTo } from "@/auth/visible-students";
import { database } from "@/db/database";
import { floorParam } from "@/features/dorm/activities-address";
import { ActivitiesScreen } from "@/features/dorm/activities-screen";
import { activitiesScreensOf } from "@/features/dorm/activities-screens";
import { DormGuardPanel } from "@/features/dorm/dorm-guard-panel";
import { GuardStandIns } from "@/features/dorm/dorm-guard-stand-in";
import { readGuardView } from "@/features/dorm/dorm-guard-view";
import { readStandIns } from "@/features/dorm/dorm-guards";
import { DutyPanel } from "@/features/dorm/duty-panel";
import { readDutyView } from "@/features/dorm/duty-view";
import { FloorAttendancePanel } from "@/features/dorm/floor-attendance-form";
import { readFloorPanels } from "@/features/dorm/floor-attendance-panel";
import { mayOnOwnFloor } from "@/features/dorm/floor-switches";
import { MealDutyPanel } from "@/features/dorm/meal-duty-panel";
import { readMealDutyView } from "@/features/dorm/meal-duty-view";
import { OwnRoomLine } from "@/features/dorm/own-room-line";
import { readOwnWarning } from "@/features/dorm/own-warning";
import { ActivitiesWarning } from "@/features/dorm/own-warning-view";
import { readResidentActivities } from "@/features/dorm/resident-activities";
import { ResidentActivitiesView } from "@/features/dorm/resident-activities-view";
import { readOwnAttendance } from "@/features/dorm/resident-attendance";
import { residentHeader } from "@/features/dorm/resident-header";
import { ResidentWeekView } from "@/features/dorm/resident-week-view";
import { firstParam, type SearchParams } from "@/ui/search-params";
import { TabbedHead } from "@/ui/tabbed-head";

/**
 * The resident part: today's and the next activities of the student's
 * group, and their own attendance, with a warning when a clarification
 * of theirs was rejected or they have an SP. A floor commander fills
 * "Presensi lantai" of today's activities that ask for it above. While
 * these are paused and their floor is not switched on, only "Jadwal
 * harian" of this week. Null for
 * an account whose roles give no resident part, or whose student lives in
 * no dorm today.
 */
async function residentPartOf(
  account: Account,
  moment: Date,
  searchParams: SearchParams,
) {
  if (!activitiesScreensOf(account.roles).own) return null;
  const answer = await readResidentActivities(database(), account, moment);
  if (answer.kind === "refused") return null;
  const isPaused = hasPausedActions(account.roles);
  const today = campusDay(moment);
  const seesOwn = await mayOnOwnFloor(
    database(),
    account,
    "view_own_dorm_attendance",
    today,
  );
  const duty = await readDutyView(
    database(),
    account,
    {
      activityId: firstParam(searchParams.tugas) || null,
      floor: floorParam(firstParam(searchParams.tugaslantai)),
    },
    moment,
  );
  const guard = await readGuardView(
    database(),
    account,
    {
      activityId: firstParam(searchParams.jaga) || null,
      floor: floorParam(firstParam(searchParams.jagalantai)),
    },
    moment,
  );
  const mealDuty = await readMealDutyView(
    database(),
    account,
    {
      activityId: firstParam(searchParams.makan) || null,
      floor: floorParam(firstParam(searchParams.makanlantai)),
    },
    moment,
  );
  const standIns = await readStandIns(database(), account, moment);
  const dutyPart = (
    <>
      <GuardStandIns standIns={standIns} />
      {guard !== null && <DormGuardPanel view={guard} />}
      {duty !== null && <DutyPanel view={duty} />}
      {mealDuty !== null && <MealDutyPanel view={mealDuty} />}
    </>
  );
  if (isPaused && !seesOwn) {
    const { week, now } = answer.activities;
    return (
      <>
        {dutyPart}
        <ResidentWeekView week={week} now={now} />
      </>
    );
  }
  const [own, warning, floors] = await Promise.all([
    readOwnAttendance(database(), account, moment),
    // The warning stays paused: a floor switched on gives attendance only.
    isPaused ? null : readOwnWarning(database(), account, moment),
    readFloorPanels(database(), account, moment),
  ]);
  return (
    <>
      {warning !== null && <ActivitiesWarning warning={warning} />}
      {dutyPart}
      {floors.map((floor) => (
        <FloorAttendancePanel key={floor.activity.id} view={floor} />
      ))}
      <ResidentActivitiesView
        activities={answer.activities}
        attendance={own.kind === "shown" ? own.attendance : null}
      />
    </>
  );
}

/**
 * The tab Kegiatan asrama. Staff see the schedule; the Peserta are
 * counted among the students the account sees through the roles that may
 * see it: for Ketua Program Studi their own students only. A student who
 * lives in the dorm sees the resident part. A resident who is also staff
 * sees the resident part above the staff screen.
 */
export default async function DormActivitiesPage(
  props: PageProps<"/asrama/kegiatan">,
) {
  const opened = await openPage("asrama", "kegiatan");
  const { account } = opened;
  const tabs = { pagePath: "asrama", tabs: opened.tabs, open: "kegiatan" };
  const searchParams = await props.searchParams;
  const residentPart = await residentPartOf(account, new Date(), searchParams);
  if (activitiesScreensOf(account.roles).staff) {
    return (
      <ActivitiesScreen
        tabs={tabs}
        searchParams={searchParams}
        visible={visibleTo(rowLimitForAction(account, "view_dorm_activities"))}
        mayEdit={may(account.roles, "edit_dorm_activities")}
        mayManage={may(account.roles, "manage_dorm_activities")}
        mayErase={may(account.roles, "erase_dorm_activities")}
        mayCount={may(account.roles, "count_dorm_attendance")}
        mayViewCommanders={may(account.roles, "view_floor_commanders")}
        mayFillFloors={
          may(account.roles, "fill_any_floor") ||
          may(account.roles, "fill_worship_attendance") ||
          may(account.roles, "fill_meal_attendance")
        }
        attendanceVisible={
          may(account.roles, "view_dorm_attendance")
            ? visibleTo(rowLimitForAction(account, "view_dorm_attendance"))
            : null
        }
        ownPart={residentPart}
        actor={account}
      />
    );
  }
  if (residentPart === null) forbidden();
  return (
    <>
      <TabbedHead title="Asrama" tabs={tabs} />
      <OwnRoomLine room={await residentHeader(account.studentId)} />
      {residentPart}
    </>
  );
}
