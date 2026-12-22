import { and, eq, isNull } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "./connect";
import { SAMPLE_COUNSELLOR_DUTIES } from "./sample-counsellor-duties";
import { accounts, counsellorDuties } from "./schema";
import { momentOf, sampleAccountOf } from "./seed-siku-adjustments";

/** The staff account of a sample name, never a student's own. */
export async function staffAccountNamed(
  db: Database,
  name: string,
): Promise<string> {
  const [found] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.name, name), isNull(accounts.studentId)));
  if (!found) throw new Error(`The sample account ${name} is missing.`);
  return found.id;
}

/**
 * Adds the sample days on duty of the sample Konselor, as set by the
 * sample Kepala Unit. The sample accounts must be there already. `today`
 * is today on campus.
 */
export async function addSampleCounsellorDuties(
  db: Database,
  today: string,
  now: Date = new Date(),
): Promise<void> {
  const changedBy = await sampleAccountOf(db, "head_of_unit");
  for (const sample of SAMPLE_COUNSELLOR_DUTIES) {
    await db.insert(counsellorDuties).values({
      accountId: await staffAccountNamed(db, sample.name),
      days: sample.days,
      changedBy,
      changedAt: momentOf(daysAfter(today, -sample.daysAgo), now),
    });
  }
}
