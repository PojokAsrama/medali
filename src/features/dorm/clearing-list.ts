import { and, count, desc, eq, isNotNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, dormViolations, students } from "@/db/schema";
import { pageWithin } from "@/ui/list-pages";
import { inPeriodDays } from "./violation-conditions";
import { type Punishment, VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import type { PeriodDays } from "./violation-periods";

/** A cleared violation, as "Riwayat pemutihan" shows it. */
export interface ShownClearing {
  /** The violation. */
  id: string;
  studentId: string;
  name: string;
  nim: string;
  day: string;
  reason: string;
  punishment: Punishment;
  otherPunishment: string;
  /** Alasan of the clearing. */
  clearingReason: string;
  /** The name of the account that cleared it. */
  clearedBy: string;
  clearedAt: Date;
}

export interface ClearingList {
  rows: ShownClearing[];
  /** How many violations of the semester are cleared. */
  matching: number;
  page: number;
}

/**
 * "Riwayat pemutihan": the violations of the students
 * `visible` holds, on a day of the semester, that are cleared now, the
 * latest cleared first, 20 a page. An undone clearing leaves the list;
 * the log keeps it.
 */
export async function readClearingList(
  db: Database,
  visible: SQL,
  semester: PeriodDays,
  page: number,
): Promise<ClearingList> {
  const where = and(
    visible,
    isNotNull(dormViolations.clearedAt),
    inPeriodDays(semester),
  );
  const [counted] = await db
    .select({ matching: count() })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(where);
  const matching = counted?.matching ?? 0;
  const shown = pageWithin(page, matching, VIOLATIONS_PAGE_SIZE);
  const rows = await db
    .select({
      id: dormViolations.id,
      studentId: dormViolations.studentId,
      name: students.name,
      nim: students.nim,
      day: dormViolations.day,
      reason: dormViolations.reason,
      punishment: dormViolations.punishment,
      otherPunishment: dormViolations.otherPunishment,
      clearingReason: dormViolations.clearingReason,
      clearedBy: accounts.name,
      clearedAt: dormViolations.clearedAt,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .innerJoin(accounts, eq(accounts.id, dormViolations.clearedBy))
    .where(where)
    .orderBy(desc(dormViolations.clearedAt), desc(dormViolations.id))
    .limit(VIOLATIONS_PAGE_SIZE)
    .offset((shown - 1) * VIOLATIONS_PAGE_SIZE);
  return { rows: rows.flatMap(withMoment), matching, page: shown };
}

/** A row read where the moment cannot be empty, typed as such. */
function withMoment<Row extends { clearedAt: Date | null }>(
  row: Row,
): (Row & { clearedAt: Date })[] {
  const { clearedAt } = row;
  if (clearedAt === null) return [];
  return [{ ...row, clearedAt }];
}
