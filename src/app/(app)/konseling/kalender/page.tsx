import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { isUuid } from "@/db/is-uuid";
import { CalendarTab } from "@/features/counselling/counselling-tab-screens";
import { readDormReferrals } from "@/features/counselling/dorm-referrals";
import { readMonthCalendar } from "@/features/counselling/month-calendar";
import {
  readAskedSchedule,
  readCalendarMonth,
  wholeListAddress,
} from "@/features/counselling/month-calendar-address";
import { readReferralPage } from "@/features/counselling/referral-address";
import { readScheduleListParams } from "@/features/counselling/schedule-address";
import {
  readScheduleBoard,
  readScheduleCard,
} from "@/features/counselling/schedule-board";

/**
 * The tab Kalender of Konselor: "Rujukan potensi kesehatan mental dari
 * asrama", "Kalender konseling" and "Jadwal konseling". Each read checks its own right again.
 */
export default async function CounsellingCalendarPage(
  props: PageProps<"/konseling/kalender">,
) {
  const opened = await openPage("konseling", "kalender");
  const { account } = opened;
  const tabs = { pagePath: "konseling", tabs: opened.tabs, open: "kalender" };
  const params = await props.searchParams;
  const { filter, page, kind } = readScheduleListParams(params);
  const [referrals, board, calendar] = await Promise.all([
    readDormReferrals(
      database(),
      account,
      readReferralPage(params),
      campusDay(),
    ),
    readScheduleBoard(database(), account, { filter, page, kind }),
    readMonthCalendar(database(), account, readCalendarMonth(params)),
  ]);
  // A mark of the calendar asks for one request: shown alone when it is
  // one Konselor may see, and otherwise the list as it is.
  const asked = readAskedSchedule(params);
  const card =
    board !== null && calendar !== null && asked !== null && isUuid(asked)
      ? await readScheduleCard(database(), account, asked)
      : null;
  const alone =
    card === null
      ? null
      : { card, back: wholeListAddress(calendar?.month ?? null) };
  return (
    <CalendarTab
      tabs={tabs}
      referrals={referrals}
      schedules={board === null ? null : { board, filter, kind, alone }}
      calendar={calendar}
      mayFollowUp={may(account.roles, "manage_counselling_consent")}
      mayKeepSessions={may(account.roles, "keep_counselling_sessions")}
    />
  );
}
