import { and, asc, count, eq, isNull, ne, type SQL } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormViolations, students } from "@/db/schema";
import { pageWithin } from "@/ui/list-pages";
import type { UntypedViolation } from "./untyped-violation";
import { NOT_REMOVED } from "./violation-conditions";
import { BAM_CLARIFICATION, VIOLATIONS_PAGE_SIZE } from "./violation-ids";

export interface UntypedViolations {
  rows: UntypedViolation[];
  /** How many violations have no type in all. */
  matching: number;
  page: number;
}

/**
 * Recorded before "Jenis pelanggaran" existed, so without a type, and
 * neither cancelled nor removed. Klarifikasi ke BAM is left out: it has
 * no type and never counts.
 */
export const UNTYPED = and(
  isNull(dormViolations.typeId),
  isNull(dormViolations.cancelledAt),
  NOT_REMOVED,
  ne(dormViolations.punishment, BAM_CLARIFICATION),
);

/**
 * "Pelanggaran belum berjenis": the violations of the students `visible`
 * holds that have no type and are not cancelled, the oldest day first,
 * 20 a page.
 */
export async function readUntypedViolations(
  db: Database,
  visible: SQL,
  page: number,
): Promise<UntypedViolations> {
  const where = and(UNTYPED, visible);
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
      day: dormViolations.day,
      name: students.name,
      nim: students.nim,
      dorm: dormViolations.dorm,
      reason: dormViolations.reason,
    })
    .from(dormViolations)
    .innerJoin(students, eq(students.id, dormViolations.studentId))
    .where(where)
    .orderBy(
      asc(dormViolations.day),
      asc(students.name),
      asc(dormViolations.id),
    )
    .limit(VIOLATIONS_PAGE_SIZE)
    .offset((shown - 1) * VIOLATIONS_PAGE_SIZE);
  return { rows, matching, page: shown };
}
