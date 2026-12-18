import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "./connect";
import { SAMPLE_CLOSED_CASES } from "./sample-counselling-cases";
import { counsellingCaseChanges, counsellingCases } from "./schema";
import { counsellorId, studentOf } from "./seed-counselling-consents";
import { momentOf } from "./seed-siku-adjustments";

/**
 * Adds the sample closings of counselling, each with its log line, as the
 * work of the sample Konselor. The sample students, accounts and
 * schedules must be there already. `today` is today on campus.
 */
export async function addSampleCounsellingCases(
  db: Database,
  today: string,
  now: Date = new Date(),
): Promise<void> {
  const changedBy = await counsellorId(db);
  for (const sample of SAMPLE_CLOSED_CASES) {
    const student = await studentOf(db, sample.nim);
    const changedAt = momentOf(daysAfter(today, -sample.daysAgo), now);
    const [added] = await db
      .insert(counsellingCases)
      .values({
        studentId: student.id,
        status: "closed",
        changedBy,
        changedAt,
      })
      .returning({ id: counsellingCases.id });
    if (!added) throw new Error("A sample closing was not added.");
    await db.insert(counsellingCaseChanges).values({
      caseId: added.id,
      changedBy,
      changedAt,
      statusBefore: "open",
      statusAfter: "closed",
    });
  }
}
