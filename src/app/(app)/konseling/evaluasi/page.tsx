import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { EvaluationTab } from "@/features/counselling/counselling-tab-screens";
import { readEvaluationRecap } from "@/features/counselling/evaluation-recap";
import {
  readRecapCounsellor,
  readRecapPeriod,
} from "@/features/counselling/evaluation-recap-address";

/** The tab Evaluasi of Konselor and Kepala Unit: "Rekap Evaluasi Konseling". */
export default async function CounsellingEvaluationPage(
  props: PageProps<"/konseling/evaluasi">,
) {
  const opened = await openPage("konseling", "evaluasi");
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "evaluasi" };
  const params = await props.searchParams;
  const asked = {
    periodId: readRecapPeriod(params),
    counsellorId: readRecapCounsellor(params),
  };
  return (
    <EvaluationTab
      tabs={tabs}
      recap={await readEvaluationRecap(database(), opened.account, asked)}
    />
  );
}
