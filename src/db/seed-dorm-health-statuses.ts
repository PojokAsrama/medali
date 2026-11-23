import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "./connect";
import type { SamplePeriod } from "./sample-data";
import { SAMPLE_DORM_HEALTH_STATUSES } from "./sample-dorm-health-statuses";
import { dormHealthStatusChanges, dormHealthStatuses } from "./schema";
import { noteResidents } from "./seed-health-notes";
import { momentOf, sampleAccountOf } from "./seed-siku-adjustments";

/**
 * Adds the sample health statuses of dorm residents, each with the log
 * line of its setting, as the work of the sample Pengelola Asrama, BAM -
 * Kesehatan or Kepala Unit. The residents' kelompok pengasuhan must be
 * there already. `today` is today on campus.
 */
export async function addSampleDormHealthStatuses(
  db: Database,
  period: SamplePeriod,
  today: string,
  now: Date = new Date(),
): Promise<void> {
  const residents = await noteResidents(db, period);
  const setters = {
    dorm_manager: await sampleAccountOf(db, "dorm_manager"),
    bam_health: await sampleAccountOf(db, "bam_health"),
    head_of_unit: await sampleAccountOf(db, "head_of_unit"),
  };
  for (const sample of SAMPLE_DORM_HEALTH_STATUSES) {
    const studentId = residents[sample.resident];
    if (studentId === undefined) {
      throw new Error("There are too few sample residents for the statuses.");
    }
    const changedBy = setters[sample.savedAs];
    const changedAt = momentOf(daysAfter(today, -sample.daysAgo), now);
    const { status } = sample;
    await db
      .insert(dormHealthStatuses)
      .values({ studentId, status, changedBy, changedAt });
    await db.insert(dormHealthStatusChanges).values({
      studentId,
      statusBefore: null,
      statusAfter: status,
      changedBy,
      changedAt,
    });
  }
}
