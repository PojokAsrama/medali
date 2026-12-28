import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { PublishedTab } from "@/features/counselling/counselling-tab-screens";
import { readPublishedPage } from "@/features/counselling/published-address";
import { readPublishedList } from "@/features/counselling/published-list";

/**
 * The tab Publikasi Kesehatan Mental of Konselor: "Daftar Mahasiswa yang
 * Dipublikasikan". The read checks the right again.
 */
export default async function CounsellingPublishedPage(
  props: PageProps<"/konseling/publikasi">,
) {
  const opened = await openPage("konseling", "publikasi");
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "publikasi" };
  const page = readPublishedPage(await props.searchParams);
  return (
    <PublishedTab
      tabs={tabs}
      list={await readPublishedList(database(), opened.account, page)}
    />
  );
}
