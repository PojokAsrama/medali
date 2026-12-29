import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { counsellingCaseChanges, counsellingCases } from "@/db/schema";
import type { CaseStatus } from "./case-ids";

/** Made-up counselling statuses for the checks of this area. */

/** A student whose counselling was closed, with its log line. */
export async function closeTestCase(
  db: Database,
  studentId: string,
  by: string,
  at: Date = new Date("2026-10-19T03:00:00Z"),
): Promise<void> {
  const changed = { changedBy: by, changedAt: at };
  const [added] = await db
    .insert(counsellingCases)
    .values({ studentId, status: "closed", ...changed })
    .returning({ id: counsellingCases.id });
  if (!added) throw new Error("The status was not added.");
  await db.insert(counsellingCaseChanges).values({
    caseId: added.id,
    ...changed,
    statusBefore: "open",
    statusAfter: "closed",
  });
}

/** The status kept of a student, or null for one never closed. */
export async function testCaseStatus(
  db: Database,
  studentId: string,
): Promise<CaseStatus | null> {
  const [kept] = await db
    .select({ status: counsellingCases.status })
    .from(counsellingCases)
    .where(eq(counsellingCases.studentId, studentId));
  return kept?.status ?? null;
}
