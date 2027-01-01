import { daysAfter } from "@/academic-periods/days-after";
import { daysIn, firstDayOf, lastDayOf } from "@/academic-periods/month-grid";
import { database } from "@/db/database";
import type { TabLinksProps } from "@/ui/tab-links";
import { TabbedHead } from "@/ui/tabbed-head";
import {
  KapingSchedulePanel,
  KapingTeamsPanel,
  OwnKapingPanel,
} from "./kaping-panels";
import {
  daysOnEnd,
  kapingDay,
  OWN_DAYS_AHEAD,
  ownDays,
} from "./kaping-schedule";
import { readDayTeams, readKapingMembers } from "./kaping-store";

/** Presensi Kaping: one's own days, the schedule of a month, and the teams. */
export async function KapingScreen({
  tabs,
  month,
  today,
  ownStudentId,
  seesTeams,
  mayManage,
}: {
  tabs: TabLinksProps;
  month: string;
  today: string;
  /** The Kaping who looks, or null for staff. */
  ownStudentId: string | null;
  seesTeams: boolean;
  mayManage: boolean;
}) {
  const db = database();
  const from = firstDayOf(month);
  const to = lastDayOf(month);
  const [members, dayTeams, ownDayTeams] = await Promise.all([
    readKapingMembers(db),
    readDayTeams(db, from, to),
    readDayTeams(db, today, daysAfter(today, OWN_DAYS_AHEAD)),
  ]);
  const own = members.find(({ studentId }) => studentId === ownStudentId);
  return (
    <>
      <TabbedHead
        title="Asrama"
        tabs={tabs}
        lede="Jadwal in-charge kakak pendamping (Kaping) Dana Rakca dan Cipta Bakti."
      />
      {own && (
        <OwnKapingPanel
          member={own}
          days={ownDays(own, today, ownDayTeams)}
          today={today}
        />
      )}
      <KapingSchedulePanel
        month={month}
        days={daysOnEnd(from, daysIn(month)).map((day) =>
          kapingDay(day, members, dayTeams),
        )}
        today={today}
        mayManage={mayManage}
      />
      {seesTeams && (
        <KapingTeamsPanel
          members={members}
          today={today}
          mayManage={mayManage}
        />
      )}
    </>
  );
}
