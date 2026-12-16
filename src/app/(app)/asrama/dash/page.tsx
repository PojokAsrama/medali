import { forbidden } from "next/navigation";
import { may, rowLimitForAction } from "@/auth/access";
import { openPage } from "@/auth/open-page";
import { visibleTo } from "@/auth/visible-students";
import { database } from "@/db/database";
import { dormChoiceOf } from "@/features/dorm/dashboard-address";
import { dormsOfChoice } from "@/features/dorm/dashboard-dorms";
import { loadDormHealth } from "@/features/dorm/dashboard-health";
import { DashboardScreen } from "@/features/dorm/dashboard-screen";
import { shareDashboardReads } from "@/features/dorm/dashboard-shared";
import { loadDashboard } from "@/features/dorm/dashboard-view";
import { pageOf } from "@/features/dorm/leave-address";

/**
 * The tab Dashboard asrama. Its numbers count the residents of the dorms
 * of the Asrama choice in the address that the account sees through the
 * roles that may see it: for Ketua Program Studi their own students
 * only. The names, Tujuan and rooms of those out of the dorm are read
 * only for an account with the right to them, among the students that
 * right lets it see. The health panels are read only for an account with
 * the right to each, among the residents it lets it see.
 */
export default async function DormDashboardPage(
  props: PageProps<"/asrama/dash">,
) {
  const opened = await openPage("asrama", "dash");
  const { account } = opened;
  if (!may(account.roles, "view_dorm_dashboard")) forbidden();
  const tabs = { pagePath: "asrama", tabs: opened.tabs, open: "dash" };
  const reader = {
    visible: visibleTo(rowLimitForAction(account, "view_dorm_dashboard")),
    namesVisible: may(account.roles, "view_dorm_dashboard_names")
      ? visibleTo(rowLimitForAction(account, "view_dorm_dashboard_names"))
      : null,
  };
  const params = await props.searchParams;
  const dorm = dormChoiceOf(params);
  const dorms = dormsOfChoice(dorm);
  const db = database();
  const now = new Date();
  const shared = shareDashboardReads(db, now, dorms);
  const [view, health] = await Promise.all([
    loadDashboard(db, reader, now, pageOf(params), dorms, shared),
    loadDormHealth(db, account, now, dorms, shared),
  ]);
  return (
    <DashboardScreen
      tabs={tabs}
      view={view}
      health={health}
      mayCount={may(account.roles, "count_dorm_attendance")}
      dorm={dorm}
    />
  );
}
