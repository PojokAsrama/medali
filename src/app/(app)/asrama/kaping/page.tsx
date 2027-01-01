import { forbidden } from "next/navigation";
import { campusDay } from "@/academic-periods/campus-day";
import { may } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { readKapingMonth } from "@/features/dorm/kaping-address";
import { isActiveKaping } from "@/features/dorm/kaping-duty";
import { KapingScreen } from "@/features/dorm/kaping-screen";

export default async function KapingPage(props: PageProps<"/asrama/kaping">) {
  const opened = await openPage("asrama", "kaping");
  const { account } = opened;
  const seesAll = may(account.roles, "view_kaping_schedule");
  const isKaping =
    may(account.roles, "view_own_kaping_schedule") &&
    (await isActiveKaping(database(), account.studentId));
  if (!seesAll && !isKaping) forbidden();
  const today = campusDay();
  return (
    <KapingScreen
      tabs={{ pagePath: "asrama", tabs: opened.tabs, open: "kaping" }}
      month={readKapingMonth(await props.searchParams, today)}
      today={today}
      ownStudentId={isKaping ? account.studentId : null}
      seesTeams={seesAll}
      mayManage={may(account.roles, "manage_kaping_schedule")}
    />
  );
}
