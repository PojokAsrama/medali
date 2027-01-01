import { campusDay } from "@/academic-periods/campus-day";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { TasksTab } from "@/features/counselling/counselling-tab-screens";
import { readScheduleTasks } from "@/features/counselling/counselling-tasks";
import { TASKS_SHOWN } from "@/features/counselling/counselling-tasks-view";
import { readDormReferrals } from "@/features/counselling/dorm-referrals";
import { ReadTasksAgain } from "@/features/counselling/read-tasks-again";

/**
 * The tab Tugas Saya of Konselor: the requests, sessions and dorm
 * referrals that wait for them. Each read checks the right again.
 */
export default async function CounsellingTasksPage() {
  const opened = await openPage("konseling", "tugas");
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "tugas" };
  const now = new Date();
  const [schedules, referrals] = await Promise.all([
    readScheduleTasks(database(), opened.account, now),
    readDormReferrals(database(), opened.account, 1, campusDay(now), {
      notFollowedUp: true,
      pageSize: TASKS_SHOWN,
    }),
  ]);
  return (
    <>
      <ReadTasksAgain readAt={now.toISOString()} />
      <TasksTab tabs={tabs} schedules={schedules} referrals={referrals} />
    </>
  );
}
