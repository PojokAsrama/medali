import { campusDay } from "@/academic-periods/campus-day";
import { daysAfter } from "@/academic-periods/days-after";
import { type AccountForAccess, may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readOwnConsent } from "@/features/counselling/consent-reads";
import {
  readCounsellingList,
  readCounsellingNumbers,
} from "@/features/counselling/counselling-list";
import { readCounsellingListParams } from "@/features/counselling/counselling-list-address";
import { CounsellingScreen } from "@/features/counselling/counselling-screen";
import { readDormReferrals } from "@/features/counselling/dorm-referrals";
import { readEvaluationRecap } from "@/features/counselling/evaluation-recap";
import { readRecapPeriod } from "@/features/counselling/evaluation-recap-address";
import { readOwnHistory } from "@/features/counselling/own-history";
import { readOwnSchedules } from "@/features/counselling/own-schedules";
import { readOwnSessionSummary } from "@/features/counselling/own-sessions";
import { readReferralPage } from "@/features/counselling/referral-address";
import {
  readHistoryShown,
  readScheduleListParams,
} from "@/features/counselling/schedule-address";
import { readScheduleBoard } from "@/features/counselling/schedule-board";
import { readOwnSharing } from "@/features/counselling/sharing-reads";
import type { SearchParams } from "@/ui/search-params";

async function ownPart(account: AccountForAccess, params: SearchParams) {
  if (!may(account.roles, "answer_own_counselling_consent")) return null;
  return {
    consent: await readOwnConsent(database(), account),
    registration: await registrationPart(account, params),
    sessions: await readOwnSessionSummary(database(), account),
    sharing: await readOwnSharing(database(), account),
  };
}

async function registrationPart(
  account: AccountForAccess,
  params: SearchParams,
) {
  if (!may(account.roles, "register_own_counselling")) return null;
  const shown = readHistoryShown(params);
  const [schedules, history] = await Promise.all([
    readOwnSchedules(database(), account),
    readOwnHistory(database(), account, shown),
  ]);
  return {
    schedules,
    history: { ...history, shown },
    tomorrow: daysAfter(campusDay(), 1),
  };
}

async function schedulesPart(account: AccountForAccess, params: SearchParams) {
  const { filter, page, kind } = readScheduleListParams(params);
  const asked = { filter, page, kind };
  const board = await readScheduleBoard(database(), account, asked);
  return board === null ? null : { board, filter, kind };
}

function referralsPart(account: AccountForAccess, params: SearchParams) {
  const page = readReferralPage(params);
  return readDormReferrals(database(), account, page, campusDay());
}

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

export default async function CounsellingPage(props: PageProps<"/konseling">) {
  const { account } = await openPage("konseling");
  const searchParams = await props.searchParams;
  return (
    <CounsellingScreen
      own={await ownPart(account, searchParams)}
      mayManage={may(account.roles, "manage_counselling_consent")}
      mayKeepSessions={may(account.roles, "keep_counselling_sessions")}
      mayShare={may(account.roles, "share_counselling_data")}
      schedules={await schedulesPart(account, searchParams)}
      referrals={await referralsPart(account, searchParams)}
      students={await studentsPart(account, searchParams)}
      recap={
        await readEvaluationRecap(
          database(),
          account,
          readRecapPeriod(searchParams),
        )
      }
    />
  );
}
