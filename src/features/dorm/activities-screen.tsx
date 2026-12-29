import { randomUUID } from "node:crypto";
import type { SQL } from "drizzle-orm";
import type { ReactNode } from "react";
import { campusTime } from "@/academic-periods/campus-clock";
import { campusDay } from "@/academic-periods/campus-day";
import { may, officerGroupsOf } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { database } from "@/db/database";
import { listStudyPrograms } from "@/db/study-programs";
import type { SearchParams } from "@/ui/search-params";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import {
  openedParams,
  readActivitiesParams,
  viewsFor,
} from "./activities-address";
import { loadActivitiesView } from "./activities-view";
import { ActivityBoard } from "./activity-board";
import { readCountedDays } from "./erase-activity";
import { ManagedNote } from "./managed-note";
import { readOfferedTypes } from "./offered-types";
import { ScheduleMessageBox } from "./schedule-message-box";
import { readScheduleMessageContext } from "./schedule-message-store";

/**
 * Kegiatan asrama for staff: Jadwal harian, Kegiatan rutin, Kegiatan non
 * rutin and, for an account that may see them, Komandan lantai. `visible` is the students the account may see: the Peserta
 * are counted among them. `ownPart` is the resident part of an account
 * that also lives in the dorm, shown above the schedule.
 */
export async function ActivitiesScreen({
  tabs,
  searchParams,
  visible,
  mayEdit,
  mayManage,
  mayErase,
  mayCount,
  mayViewCommanders,
  mayFillFloors,
  attendanceVisible,
  ownPart,
  actor,
}: {
  tabs: TabLinksProps;
  searchParams: SearchParams;
  visible: SQL;
  /** Whether the account may add and change the activities. */
  mayEdit: boolean;
  /** Whether it may also mark a day off and remove an activity. */
  mayManage: boolean;
  /** Whether it may also remove an activity with its history. */
  mayErase: boolean;
  /** Whether the account may count and announce the attendance. */
  mayCount: boolean;
  /** Whether the account may see the floor commander rooms. */
  mayViewCommanders: boolean;
  /** Whether it may fill the attendance of floors, of worship or of other activities. */
  mayFillFloors: boolean;
  /** The students whose attendance it may see; null for none. */
  attendanceVisible: SQL | null;
  /** The account's own resident part; null when it has none. */
  ownPart: ReactNode;
  /** The account, with the student it belongs to or null. */
  actor: Pick<Account, "roles" | "studentId">;
}) {
  // The server's clock in campus time, so every browser sees one state.
  const moment = new Date();
  const now = { day: campusDay(moment), time: campusTime(moment) };
  const views = viewsFor(
    mayViewCommanders,
    officerGroupsOf(actor.roles).length > 0,
    may(actor.roles, "manage_meal_officers"),
  );
  const params = openedParams(
    readActivitiesParams(searchParams, now.day),
    views,
  );
  const takesMessages = mayManage && params.view === "harian";
  const [view, programs, types, countedDays, messages] = await Promise.all([
    loadActivitiesView(database(), params, {
      actor,
      visible,
      mayCount,
      mayFillFloors,
      attendanceVisible,
      now,
    }),
    mayEdit ? listStudyPrograms(database()) : [],
    mayEdit ? readOfferedTypes(database()) : [],
    mayErase ? readCountedDays(database()) : null,
    takesMessages ? readScheduleMessageContext(database(), now.day) : null,
  ]);
  return (
    <>
      <TabbedHead
        title="Asrama"
        tabs={tabs}
        lede="Jadwal kegiatan rutin dan non rutin para penghuni asrama."
      >
        {!mayEdit && <ManagedNote />}
      </TabbedHead>
      {ownPart}
      {messages && <ScheduleMessageBox context={messages} today={now.day} />}
      <ActivityBoard
        params={params}
        views={views}
        view={view}
        now={now}
        form={
          mayEdit
            ? {
                newActivityId: randomUUID(),
                mayManage,
                programs,
                types,
                countedDays,
              }
            : null
        }
        ownStudentId={actor.studentId}
      />
    </>
  );
}
