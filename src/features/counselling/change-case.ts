import { and, eq, inArray, type SQL } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  counsellingCaseChanges,
  counsellingCases,
  counsellingConsents,
  counsellingSchedules,
  students,
} from "@/db/schema";
import { ACTIVE_STATUSES } from "@/mental-health/schedule-ids";
import type { CaseStatus } from "./case-ids";
import {
  CASE_CHANGED_SINCE,
  CASE_NOT_ALLOWED,
  caseClosed,
  caseReopened,
  stillScheduled,
} from "./case-words";
import { STUDENT_NOT_FOUND } from "./consent-words";
import { counsellingListReachOf, IN_LIST } from "./counselling-list";
import { lockStudent } from "./lock-student";

/** What "Tutup sesi" and "Buka kembali" give back: nothing is saved on a refusal. */
export type CaseOutcome =
  | { kind: "kept"; done: string }
  | { kind: "refused"; error: string };

function refused(error: string): CaseOutcome {
  return { kind: "refused", error };
}

interface Change {
  actorId: string;
  studentId: string;
  status: CaseStatus;
  now: Date;
}

/**
 * Gives the student's counselling another status, with its log line.
 * False, changing nothing, when it has that status already. The student
 * must be locked by the caller, so no other change comes in between.
 */
async function changeStatus(tx: Database, change: Change): Promise<boolean> {
  const { actorId, studentId, status, now } = change;
  const [kept] = await tx
    .select({ status: counsellingCases.status })
    .from(counsellingCases)
    .where(eq(counsellingCases.studentId, studentId));
  const before = kept?.status ?? "open";
  if (before === status) return false;
  const after = { status, changedBy: actorId, changedAt: now };
  const [row] = await tx
    .insert(counsellingCases)
    .values({ studentId, ...after })
    .onConflictDoUpdate({ target: counsellingCases.studentId, set: after })
    .returning({ id: counsellingCases.id });
  if (!row) throw new Error("The counselling status was not kept.");
  await tx.insert(counsellingCaseChanges).values({
    caseId: row.id,
    changedBy: actorId,
    changedAt: now,
    statusBefore: before,
    statusAfter: status,
  });
  return true;
}

/**
 * A new registration, Penugasan or Pemanggilan opens a Closed counselling
 * again, in the transaction that adds it. The student is locked first, so
 * a "Tutup sesi" at the same moment comes wholly before or after it.
 */
export async function reopenForSchedule(
  tx: Database,
  actorId: string,
  studentId: string,
  now: Date,
): Promise<void> {
  await lockStudent(tx, studentId);
  await changeStatus(tx, { actorId, studentId, status: "open", now });
}

/** The name of a student "Daftar mahasiswa" shows the account, or null. */
async function listedName(
  tx: Database,
  reach: SQL,
  studentId: string,
): Promise<string | null> {
  const [found] = await tx
    .select({ name: students.name })
    .from(students)
    .leftJoin(
      counsellingConsents,
      eq(counsellingConsents.studentId, students.id),
    )
    .where(and(eq(students.id, studentId), reach, IN_LIST));
  return found?.name ?? null;
}

async function hasActiveSchedule(
  tx: Database,
  studentId: string,
): Promise<boolean> {
  const [found] = await tx
    .select({ id: counsellingSchedules.id })
    .from(counsellingSchedules)
    .where(
      and(
        eq(counsellingSchedules.studentId, studentId),
        inArray(counsellingSchedules.status, [...ACTIVE_STATUSES]),
      ),
    )
    .limit(1);
  return found !== undefined;
}

/**
 * "Tutup sesi" (`closed`) or "Buka kembali" (`open`) of a student of
 * "Daftar mahasiswa", with its log line. Refused, saving nothing, without
 * the right, for a student the list does not show the account, when the
 * status was changed first, and for closing while a schedule is active.
 * `studentId` comes from outside.
 */
export async function changeCase(
  db: Database,
  actor: AccountForAccess,
  studentId: unknown,
  status: CaseStatus,
  now: Date = new Date(),
): Promise<CaseOutcome> {
  const reach = counsellingListReachOf(actor);
  if (!may(actor.roles, "close_counselling") || reach === null) {
    return refused(CASE_NOT_ALLOWED);
  }
  if (typeof studentId !== "string" || !isUuid(studentId)) {
    return refused(STUDENT_NOT_FOUND);
  }
  return db.transaction(async (tx) => {
    await lockStudent(tx, studentId);
    const name = await listedName(tx, reach, studentId);
    if (name === null) return refused(STUDENT_NOT_FOUND);
    if (status === "closed" && (await hasActiveSchedule(tx, studentId))) {
      return refused(stillScheduled(name));
    }
    const change = { actorId: actor.id, studentId, status, now };
    if (!(await changeStatus(tx, change))) return refused(CASE_CHANGED_SINCE);
    const done = status === "closed" ? caseClosed(name) : caseReopened(name);
    return { kind: "kept", done };
  });
}
