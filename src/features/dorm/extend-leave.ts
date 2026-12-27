import { and, eq, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormLeaveExtensions, dormLeaves, students } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import { shownMoment } from "@/ui/day";
import { lettersIn } from "@/ui/letters-in";
import {
  EXTEND_NOT_ALLOWED,
  EXTENSION_OVERLAPS,
  EXTENSION_REASON_NEEDED,
  EXTENSION_REASON_TOO_LONG,
  type ExtensionReach,
  extensionFault,
  NEW_END_NEEDED,
  newEndFault,
} from "./extension-rules";
import {
  EXTENSION_REASON_MAX_LENGTH,
  EXTENSION_REASON_MIN_LENGTH,
} from "./leave-ids";
import { LEAVE_NOT_FOUND } from "./leave-messages";
import { leaveExtensionReach } from "./leave-reach";
import { lockStudent, overlapsOwn } from "./leave-store";
import { momentOf } from "./leave-time";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import { lockLeave } from "./return-store";

/** Whose return time the roles of an account may make later. */
export function extensionReachOf(roles: readonly RoleId[]): ExtensionReach {
  if (may(roles, "extend_dorm_leave")) return "all";
  if (may(roles, "extend_sick_dorm_leave")) return "sick";
  return "none";
}

function checkedReason(sent: string): Parsed<string> {
  const reason = sent.trim();
  const letters = lettersIn(reason);
  if (letters < EXTENSION_REASON_MIN_LENGTH) return EXTENSION_REASON_NEEDED;
  if (letters > EXTENSION_REASON_MAX_LENGTH) return EXTENSION_REASON_TOO_LONG;
  return { ok: true, value: reason };
}

/** Whose leave it is, or undefined when it is not there or out of reach. */
async function studentOf(db: Database, reach: SQL, leaveId: string) {
  const [found] = await db
    .select({ studentId: dormLeaves.studentId })
    .from(dormLeaves)
    .innerJoin(students, eq(students.id, dormLeaves.studentId))
    .where(and(eq(dormLeaves.id, leaveId), reach));
  return found?.studentId;
}

async function extend(
  tx: Database,
  actor: AccountForAccess,
  leaveId: string,
  studentId: string,
  newEnd: Date,
  reason: string,
): Promise<Parsed<string>> {
  // The student first, as asking for leave does, so no new request of
  // theirs slips into the added time.
  await lockStudent(tx, studentId);
  const leave = await lockLeave(tx, leaveId);
  if (!leave) return LEAVE_NOT_FOUND;
  const { startsAt, endsAt } = leave;
  const fault =
    extensionFault(leave) ?? newEndFault(leave, newEnd, shownMoment(endsAt));
  if (fault !== null) return fault;
  const added = { start: startsAt, end: newEnd };
  if (await overlapsOwn(tx, studentId, added, leaveId)) {
    return EXTENSION_OVERLAPS;
  }
  await tx.insert(dormLeaveExtensions).values({
    leaveId,
    previousEndsAt: endsAt,
    newEndsAt: newEnd,
    reason,
    extendedBy: actor.id,
    extendedAt: WRITTEN_NOW,
  });
  await tx
    .update(dormLeaves)
    .set({ endsAt: newEnd })
    .where(eq(dormLeaves.id, leaveId));
  return { ok: true, value: shownMoment(newEnd) };
}

/**
 * "Perpanjang jam kembali": gives approved Izin pesiar or Izin khusus a
 * later return time, a time on campus such as 2026-10-14T21:00, also once
 * the one it had has passed, and keeps the time before, the new one, who,
 * when and why. Answers with the new time as the screens show it. BAM -
 * Kesehatan extends only "Sakit atau berobat", any other leave being
 * answered to it as one that is not there. Refused for a role that may
 * not extend, for the account's own leave, for leave that is not
 * approved or whose return is kept, and for a time the rules refuse or
 * that runs into another leave of the resident. The student and the leave
 * are held while they are checked and changed, so an extension and a
 * recorded return, or two extensions, at the same moment are made one
 * after the other.
 */
export async function extendLeave(
  db: Database,
  actor: AccountForAccess,
  leaveId: string,
  sentEnd: string,
  sentReason: string,
): Promise<Parsed<string>> {
  const reach = leaveExtensionReach(actor);
  if (reach === null) return EXTEND_NOT_ALLOWED;
  if (!isUuid(leaveId)) return LEAVE_NOT_FOUND;
  const newEnd = momentOf(sentEnd);
  if (newEnd === null) return NEW_END_NEEDED;
  const reason = checkedReason(sentReason);
  if (!reason.ok) return reason;
  const studentId = await studentOf(db, reach, leaveId);
  if (studentId === undefined) return LEAVE_NOT_FOUND;
  if (isOwnRecord(actor.studentId, studentId)) return OWN_RECORD;
  return db.transaction((tx) =>
    extend(tx, actor, leaveId, studentId, newEnd, reason.value),
  );
}
