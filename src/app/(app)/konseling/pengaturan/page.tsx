import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { SettingsTab } from "@/features/counselling/counselling-tab-screens";
import { readDutyList } from "@/features/counselling/duty-list";

/** The tab Pengaturan of Kepala Unit and Konselor: "Konselor yang bertugas". */
export default async function CounsellingSettingsPage() {
  const opened = await openPage("konseling", "pengaturan");
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "pengaturan" };
  return (
    <SettingsTab
      tabs={tabs}
      list={await readDutyList(database(), opened.account)}
    />
  );
}
