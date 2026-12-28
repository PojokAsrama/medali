import { forbidden } from "next/navigation";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import { openPage } from "@/auth/open-page";
import { database } from "@/db/database";
import { extensionReachOf } from "@/features/dorm/extend-leave";
import {
  ownLeavePageOf,
  readLeaveListParams,
} from "@/features/dorm/leave-address";
import { readLeaveBoard } from "@/features/dorm/leave-list";
import {
  leaveAttachmentReach,
  leaveBoardReach,
} from "@/features/dorm/leave-reach";
import { leaveScreensOf } from "@/features/dorm/leave-screens";
import { type OwnLeave, readOwnLeave } from "@/features/dorm/own-leave";
import { residentHeader } from "@/features/dorm/resident-header";
import {
  ResidentLeavePart,
  ResidentLeaveScreen,
} from "@/features/dorm/resident-leave-screen";
import { reviewersOf } from "@/features/dorm/review-leave";
import { StaffLeaveScreen } from "@/features/dorm/staff-leave-screen";
import type { SearchParams } from "@/ui/search-params";

/**
 * The student's own requests, on the page of "Riwayat izin saya" the
 * address asks for. Null for an account whose roles give no resident
 * part, or whose student lives in no dorm today.
 */
async function ownLeaveOf(
  account: Account,
  searchParams: SearchParams,
): Promise<OwnLeave | null> {
  if (!leaveScreensOf(account.roles).own) return null;
  const page = ownLeavePageOf(searchParams);
  const answer = await readOwnLeave(database(), account, page, new Date());
  if (answer.kind === "refused") return null;
  return answer.leave;
}

/**
 * The tab Perizinan asrama. Staff see the requests of the students they
 * may see through the roles that may see leave: Ketua Program Studi
 * those of their own program only, and BAM - KI every request through
 * the right to review. A student who lives in the dorm asks
 * for leave and sees their own requests. A resident who is also staff
 * sees the resident part above the staff screen.
 */
export default async function DormLeavePage(props: PageProps<"/asrama/izin">) {
  const opened = await openPage("asrama", "izin");
  const { account } = opened;
  const tabs = { pagePath: "asrama", tabs: opened.tabs, open: "izin" };
  const searchParams = await props.searchParams;
  const screens = leaveScreensOf(account.roles);
  const staffList = screens.staff
    ? readLeaveListParams(searchParams, screens.kinds)
    : null;
  const leave = await ownLeaveOf(account, searchParams);
  const part =
    leave === null
      ? null
      : {
          leave,
          newLeaveId: crypto.randomUUID(),
          newReportId: crypto.randomUUID(),
          staffList,
        };
  const visible = staffList === null ? null : leaveBoardReach(account);
  if (staffList !== null && visible !== null) {
    const board = await readLeaveBoard(
      database(),
      visible,
      staffList.filters,
      staffList.page,
      new Date(),
      leaveAttachmentReach(account),
    );
    return (
      <StaffLeaveScreen
        tabs={tabs}
        params={staffList}
        board={board}
        rights={{
          decide: may(account.roles, "decide_dorm_leave"),
          verify: may(account.roles, "verify_dorm_return"),
          check: may(account.roles, "check_dorm_return"),
          validate: may(account.roles, "validate_dorm_return"),
          record: may(account.roles, "record_dorm_return"),
          photos: may(account.roles, "view_dorm_leave"),
          reviewers: reviewersOf(account.roles),
          extend: extensionReachOf(account.roles),
        }}
        ownPart={part === null ? null : <ResidentLeavePart {...part} />}
        ownStudentId={account.studentId}
        showsKinds={screens.kinds}
      />
    );
  }
  if (part === null) forbidden();
  return (
    <ResidentLeaveScreen
      tabs={tabs}
      room={await residentHeader(account.studentId)}
      {...part}
    />
  );
}
