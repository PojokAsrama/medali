import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { type AccountForAccess, may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readOwnConsent } from "@/features/counselling/consent-reads";
import { CounsellingScreen } from "@/features/counselling/counselling-screen";
import { readDutyChoices } from "@/features/counselling/duty-list";
import { readOwnHistory } from "@/features/counselling/own-history";
import { readOwnSchedules } from "@/features/counselling/own-schedules";
import { readOwnSessionSummary } from "@/features/counselling/own-sessions";
import { readHistoryShown } from "@/features/counselling/schedule-address";
import { readOwnSharing } from "@/features/counselling/sharing-reads";
import type { SearchParams } from "@/ui/search-params";

async function registrationPart(
  account: AccountForAccess,
  params: SearchParams,
) {
  if (!may(account.roles, "register_own_counselling")) return null;
  const shown = readHistoryShown(params);
  const [schedules, history, counsellors] = await Promise.all([
    readOwnSchedules(database(), account),
    readOwnHistory(database(), account, shown),
    readDutyChoices(database(), account),
  ]);
  return {
    schedules,
    counsellors,
    history: { ...history, shown },
    tomorrow: daysAfter(campusDay(), 1),
  };
}

/**
 * Konseling of the student, with no tabs: their consent, sharing,
 * sessions and requests. Staff have tabs here, so opening the page takes
 * them to their first tab instead.
 */
export default async function CounsellingPage(props: PageProps<"/konseling">) {
  const { account } = await openPage("konseling");
  if (!may(account.roles, "answer_own_counselling_consent")) forbidden();
  const searchParams = await props.searchParams;
  return (
    <CounsellingScreen
      own={{
        consent: await readOwnConsent(database(), account),
        registration: await registrationPart(account, searchParams),
        sessions: await readOwnSessionSummary(database(), account),
        sharing: await readOwnSharing(database(), account),
      }}
    />
  );
}
