import { and, eq, inArray, type SQL, sql } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { RoleId } from "@/auth/role-ids";
import { visibleTo } from "@/auth/visible-students";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import {
  academicPeriods,
  dormViolationAppeals,
  dormViolationChanges,
  dormViolations,
  dormWarningLetters,
  students,
} from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";
import { isOwnRecord, OWN_RECORD } from "./own-record";
import {
  ALREADY_REMOVED,
  CLEARED_NOT_REMOVED,
  COUNTED_IN_LETTER,
  REDUCED_NOT_REMOVED,
  REMOVAL_TOO_LATE,
  REMOVE_NOT_ALLOWED,
  REMOVED_NOT_FOUND,
} from "./removal-messages";
import {
  keptRemovalReason,
  type RemovalRights,
  type RemovalStanding,
  removalReasonFault,
  removalStanding,
} from "./removal-rules";
import { APPEAL_OF_VIOLATION } from "./violation-announcement";
import { FROM_FILE } from "./violation-conditions";

/** A removal as the form sends it: nothing in it is trusted. */
export interface SentRemoval {
  violationId: unknown;
  reason: unknown;
}

/**
 * What the roles of an account let it remove. Every account that may
 * remove any violation may remove what it entered itself.
 */
function removalRightsOf(roles: readonly RoleId[]): RemovalRights {
  return {
    entered: may(roles, "remove_dorm_violations"),
    any: may(roles, "remove_any_dorm_violations"),
  };
}

/** The rows an account may remove from. */
function removableRows(actor: AccountForAccess): SQL {
  return visibleTo(rowLimitForAction(actor, "remove_dorm_violations"));
}

const REFUSALS: Record<Exclude<RemovalStanding, "removable">, Parsed<never>> = {
  removed: ALREADY_REMOVED,
  not_announced: REMOVED_NOT_FOUND,
  reduced: REDUCED_NOT_REMOVED,
  cleared: CLEARED_NOT_REMOVED,
  in_letter: COUNTED_IN_LETTER,
  not_allowed: REMOVE_NOT_ALLOWED,
  too_late: REMOVAL_TOO_LATE,
};

interface CheckedRemoval {
  id: string;
  reason: string;
}

/**
 * The semester a violation belongs to: the academic period that started
 * last by its day, as `periodDays` gives it.
 */
const SEMESTER_OF_VIOLATION = sql`(select ${academicPeriods.id} from ${academicPeriods} where ${academicPeriods.startsOn} <= ${dormViolations.day} order by ${academicPeriods.startsOn} desc limit 1)`;

/** When the latest SP of the resident in the semester of the violation was issued. */
const LATEST_LETTER_AT =
  sql<Date | null>`(select max(${dormWarningLetters.issuedAt}) from ${dormWarningLetters} where ${dormWarningLetters.studentId} = ${dormViolations.studentId} and ${dormWarningLetters.periodId} = ${SEMESTER_OF_VIOLATION})`.mapWith(
    dormWarningLetters.issuedAt,
  );

/**
 * What a violation is to its removal, and its resident. Its read joins
 * the students, and the appeals by `APPEAL_OF_VIOLATION` with a left join.
 */
export const REMOVAL_FIELDS = {
  studentId: dormViolations.studentId,
  announcedAt: dormViolations.announcedAt,
  enteredAt: dormViolations.enteredAt,
  fromFile: FROM_FILE,
  enteredBy: dormViolations.enteredBy,
  cancelledAt: dormViolations.cancelledAt,
  reducedAt: dormViolations.reducedAt,
  clearedAt: dormViolations.clearedAt,
  removedAt: dormViolations.removedAt,
  punishment: dormViolations.punishment,
  appeal: dormViolationAppeals.status,
  appealDecidedAt: dormViolationAppeals.decidedAt,
  latestLetterAt: LATEST_LETTER_AT,
};

/**
 * The violation, held until the transaction ends, so of two removals at
 * the same moment the second waits for the first, then finds it removed;
 * a reduction at the same moment waits the same way.
 */
async function lockViolation(tx: Database, id: string, visible: SQL) {
  const [found] = await tx
    .select({ ...REMOVAL_FIELDS, day: dormViolations.day })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .leftJoin(dormViolationAppeals, APPEAL_OF_VIOLATION)
    .where(and(eq(dormViolations.id, id), visible))
    .for("update", { of: dormViolations });
  return found ?? null;
}

async function remove(
  tx: Database,
  actor: AccountForAccess,
  rights: RemovalRights,
  sent: CheckedRemoval,
  now: Date,
): Promise<Parsed<string>> {
  const found = await lockViolation(tx, sent.id, removableRows(actor));
  if (found === null) return REMOVED_NOT_FOUND;
  if (isOwnRecord(actor.studentId, found.studentId)) return OWN_RECORD;
  const standing = removalStanding(found, actor.id, rights, now);
  if (standing !== "removable") return REFUSALS[standing];
  await tx
    .update(dormViolations)
    .set({ removedBy: actor.id, removedAt: now, removalReason: sent.reason })
    .where(eq(dormViolations.id, sent.id));
  await tx.insert(dormViolationChanges).values({
    violationId: sent.id,
    changedBy: actor.id,
    changedAt: WRITTEN_NOW,
    action: "removed",
  });
  return { ok: true, value: found.day };
}

function checked(sent: SentRemoval): Parsed<CheckedRemoval> {
  const { violationId, reason } = sent;
  if (typeof violationId !== "string" || !isUuid(violationId)) {
    return REMOVED_NOT_FOUND;
  }
  const text = typeof reason === "string" ? reason : "";
  const fault = removalReasonFault(text);
  if (fault !== null) return { ok: false, error: fault };
  return {
    ok: true,
    value: { id: violationId, reason: keptRemovalReason(text) },
  };
}

/**
 * "Hapus (salah input)": an announced violation entered by mistake
 * leaves the announcement, the records and every count. It is marked
 * with Alasan, who and when, never erased, and the log gets a line. The
 * BAM member who entered it may remove it on the campus day of its
 * announcement; BAM - KI and BAM - Kabid Sisfo up to 7 days after its
 * announcement. Refused for any other role before anything is read, for
 * the account's own violation, for one not announced, cancelled,
 * reduced, cleared or removed already, for one an SP issued already counted,
 * and after the time allowed, by the server's clock `now`. What was
 * sent comes from outside and is not trusted. Gives back the day of the
 * violation.
 */
export async function removeViolation(
  db: Database,
  actor: AccountForAccess,
  sent: SentRemoval,
  now: Date,
): Promise<Parsed<string>> {
  const rights = removalRightsOf(actor.roles);
  if (!rights.entered) return REMOVE_NOT_ALLOWED;
  const removal = checked(sent);
  if (!removal.ok) return removal;
  return db.transaction((tx) => remove(tx, actor, rights, removal.value, now));
}

/**
 * Of some violations, the keys of those the account may remove at
 * `now`, by the server's clock, so "Hapus (salah input)" shows on them
 * only. None for an account without either right, and never one of the
 * account's own student.
 */
export async function readRemovableIds(
  db: Database,
  actor: AccountForAccess,
  ids: string[],
  now: Date,
): Promise<string[]> {
  const rights = removalRightsOf(actor.roles);
  if (!rights.entered) return [];
  if (ids.length === 0) return [];
  const rows = await db
    .select({ ...REMOVAL_FIELDS, id: dormViolations.id })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .leftJoin(dormViolationAppeals, APPEAL_OF_VIOLATION)
    .where(and(inArray(dormViolations.id, ids), removableRows(actor)));
  const removable: string[] = [];
  for (const row of rows) {
    if (isOwnRecord(actor.studentId, row.studentId)) continue;
    if (removalStanding(row, actor.id, rights, now) !== "removable") continue;
    removable.push(row.id);
  }
  return removable;
}
