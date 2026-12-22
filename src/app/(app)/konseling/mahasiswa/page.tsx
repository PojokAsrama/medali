import { type AccountForAccess, may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readPickableStudent } from "@/features/counselling/consent-picks";
import {
  readCounsellingList,
  readCounsellingNumbers,
} from "@/features/counselling/counselling-list";
import { readCounsellingListParams } from "@/features/counselling/counselling-list-address";
import { StudentsTab } from "@/features/counselling/counselling-tab-screens";
import { readPickParam } from "@/features/counselling/pick-address";
import type { SearchParams } from "@/ui/search-params";

async function studentsPart(account: AccountForAccess, params: SearchParams) {
  const asked = readCounsellingListParams(params);
  const [numbers, list] = await Promise.all([
    readCounsellingNumbers(database(), account),
    readCounsellingList(database(), account, asked),
  ]);
  if (numbers === null || list === null) return null;
  const mayClose = may(account.roles, "close_counselling");
  return { numbers, list, params: asked, mayClose };
}

/**
 * The tab Daftar Mahasiswa of Konselor: "Persetujuan konseling",
 * "Publikasi data kesehatan mental" and "Daftar mahasiswa". A student
 * the address asks for is picked only when the account may pick them.
 */
export default async function CounsellingStudentsPage(
  props: PageProps<"/konseling/mahasiswa">,
) {
  const opened = await openPage("konseling", "mahasiswa");
  const { account } = opened;
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "mahasiswa" };
  const params = await props.searchParams;
  const [students, asked] = await Promise.all([
    studentsPart(account, params),
    readPickableStudent(database(), account, readPickParam(params)),
  ]);
  return (
    <StudentsTab
      tabs={tabs}
      mayManageConsent={may(account.roles, "manage_counselling_consent")}
      mayKeepSessions={may(account.roles, "keep_counselling_sessions")}
      mayShare={may(account.roles, "share_counselling_data")}
      students={students}
      asked={asked}
    />
  );
}
