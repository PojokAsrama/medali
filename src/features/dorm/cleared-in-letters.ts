import { and, count, eq, gt, lt, lte } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormViolations } from "@/db/schema";
import { inPeriodDays } from "./violation-conditions";
import type { PeriodDays } from "./violation-periods";
import { fileCountedBefore } from "./violation-status";

/**
 * How many violations of a student and a semester an SP counted when it
 * was issued, that were cleared since: they were saved by then, their
 * Masa advokasi BAM was over, and they are cleared later. The SP stays;
 * Pengelola Asrama reads it beside the SP.
 */
export async function readClearedAfter(
  db: Database,
  semester: PeriodDays,
  studentId: string,
  issuedAt: Date,
): Promise<number> {
  const [found] = await db
    .select({ amount: count() })
    .from(dormViolations)
    .where(
      and(
        eq(dormViolations.studentId, studentId),
        inPeriodDays(semester),
        gt(dormViolations.clearedAt, issuedAt),
        lte(dormViolations.enteredAt, issuedAt),
        lt(dormViolations.announcedAt, fileCountedBefore(issuedAt)),
      ),
    );
  return found?.amount ?? 0;
}
