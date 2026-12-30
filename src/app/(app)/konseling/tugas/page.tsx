import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { TasksTab } from "@/features/counselling/counselling-tab-screens";
import { readScheduleTasks } from "@/features/counselling/counselling-tasks";

/**
 * The tab Tugas Saya of Konselor: the requests and sessions that wait
 * for them. The read checks the right again.
 */
export default async function CounsellingTasksPage() {
  const opened = await openPage("konseling", "tugas");
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "tugas" };
  return (
    <TasksTab
      tabs={tabs}
      schedules={
        await readScheduleTasks(database(), opened.account, new Date())
      }
    />
  );
}
