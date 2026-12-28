import { and, eq, or, type SQL, sql } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { Action } from "@/auth/roles";
import { visibleTo } from "@/auth/visible-students";
import { dormLeaves, dormReturnReports } from "@/db/schema";

/**
 * The requests an account reaches through one right: those of the
 * students that right lets it see, narrowed further when asked. None for
 * an account without the right.
 */
export function reachThrough(
  account: AccountForAccess,
  action: Action,
  narrower?: SQL,
): SQL | undefined {
  if (!may(account.roles, action)) return undefined;
  return and(visibleTo(rowLimitForAction(account, action)), narrower);
}

/** Izin khusus for "Sakit atau berobat", the only leave BAM - Kesehatan reads. */
export const SICK_LEAVE = and(
  eq(dormLeaves.kind, "special"),
  eq(dormLeaves.specialReason, "sick"),
);

/**
 * The requests an account reads on the staff screen of Perizinan
 * asrama: those of the students it may see through the right to see
 * leave, every request through the right of BAM - KI to review, and sick
 * leave in every status through that of BAM - Kesehatan. Null for an
 * account with none of them.
 */
export function leaveBoardReach(account: AccountForAccess): SQL | null {
  return (
    or(
      reachThrough(account, "view_dorm_leave"),
      reachThrough(account, "review_dorm_leave"),
      reachThrough(account, "review_sick_dorm_leave", SICK_LEAVE),
    ) ?? null
  );
}

/**
 * The leave whose return time an account may make later: every one
 * through the right of BAM - KI and BAM - Kabid Sisfo, and sick leave
 * through that of BAM - Kesehatan. Null for an account with neither.
 */
export function leaveExtensionReach(account: AccountForAccess): SQL | null {
  return (
    or(
      reachThrough(account, "extend_dorm_leave"),
      reachThrough(account, "extend_sick_dorm_leave", SICK_LEAVE),
    ) ?? null
  );
}

/**
 * The requests whose picture of "Lampiran" staff open: those of the
 * leave they see, but for BAM - KI only those that wait. Null for an
 * account with no such right.
 */
export function leaveAttachmentReach(account: AccountForAccess): SQL | null {
  return (
    or(
      reachThrough(account, "view_dorm_leave"),
      reachThrough(
        account,
        "review_dorm_leave",
        eq(dormLeaves.status, "submitted"),
      ),
      reachThrough(account, "review_sick_dorm_leave", SICK_LEAVE),
    ) ?? null
  );
}

/** Leave whose resident sent a report of a return. */
const HAS_RETURN_REPORT = sql`exists (select 1 from ${dormReturnReports} where ${dormReturnReports.leaveId} = ${dormLeaves.id})`;

/**
 * The leave whose photos of a return staff open: those of the leave they
 * see, and for BAM - KI, who checks reports of a return, those of leave
 * with such a report. Null for an account with no such right.
 */
export function leavePhotoReach(account: AccountForAccess): SQL | null {
  return (
    or(
      reachThrough(account, "view_dorm_leave"),
      reachThrough(account, "check_dorm_return", HAS_RETURN_REPORT),
    ) ?? null
  );
}

/**
 * The leave whose photos of leaving staff open: those whose photos of a
 * return they open, and for BAM - KI every leave they review, as soon as
 * the resident reported leaving. Null for an account with no such right.
 */
export function leaveDeparturePhotoReach(
  account: AccountForAccess,
): SQL | null {
  return (
    or(
      leavePhotoReach(account) ?? undefined,
      reachThrough(account, "review_dorm_leave"),
    ) ?? null
  );
}
