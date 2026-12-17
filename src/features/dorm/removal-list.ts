import { and, count, desc, eq, isNotNull, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, dormViolations, students } from "@/db/schema";
import { pageWithin } from "@/ui/list-pages";
import { inPeriodDays } from "./violation-conditions";
import { type Punishment, VIOLATIONS_PAGE_SIZE } from "./violation-ids";
import type { PeriodDays } from "./violation-periods";

/** A removed violation, as "Riwayat penghapusan" shows it. */
export interface ShownRemoval {
  /** The violation. */
  id: string;
  name: string;
  nim: string;
  day: string;
  reason: string;
  punishment: Punishment;
  otherPunishment: string;
  /** Alasan of "Hapus (salah input)". */
  removalReason: string;
  /** The name of the account that removed it. */
  removedBy: string;
  removedAt: Date;
}

export interface RemovalList {
  rows: ShownRemoval[];
  /** How many violations of the semester are removed. */
  matching: number;
  page: number;
}

/**
 * "Riwayat penghapusan": the violations of the students `visible` holds,
 * on a day of the semester, removed as a wrong entry, the latest removed
 * first, 20 a page.
 */
export async function readRemovalList(
  db: Database,
  visible: SQL,
  semester: PeriodDays,
  page: number,
): Promise<RemovalList> {
  const where = and(
    visible,
    isNotNull(dormViolations.removedAt),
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
      name: students.name,
      nim: students.nim,
      day: dormViolations.day,
      reason: dormViolations.reason,
      punishment: dormViolations.punishment,
      otherPunishment: dormViolations.otherPunishment,
      removalReason: dormViolations.removalReason,
      removedBy: accounts.name,
      removedAt: dormViolations.removedAt,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .innerJoin(accounts, eq(accounts.id, dormViolations.removedBy))
    .where(where)
    .orderBy(desc(dormViolations.removedAt), desc(dormViolations.id))
    .limit(VIOLATIONS_PAGE_SIZE)
    .offset((shown - 1) * VIOLATIONS_PAGE_SIZE);
  return { rows: rows.flatMap(withMoment), matching, page: shown };
}

/** A row read where the moment cannot be empty, typed as such. */
function withMoment<Row extends { removedAt: Date | null }>(
  row: Row,
): (Row & { removedAt: Date })[] {
  const { removedAt } = row;
  if (removedAt === null) return [];
  return [{ ...row, removedAt }];
}
