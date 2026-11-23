import { inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormHealthStatuses } from "@/db/schema";
import type { DormHealthStatus } from "./dorm-health-status-ids";

/**
 * The statuses of these students, by student; a student with none yet
 * is left out. The caller decides whose rows the account may read.
 */
export async function readStatusesOf(
  db: Database,
  studentIds: readonly string[],
): Promise<Record<string, DormHealthStatus>> {
  if (studentIds.length === 0) return {};
  const kept = await db
    .select({
      studentId: dormHealthStatuses.studentId,
      status: dormHealthStatuses.status,
    })
    .from(dormHealthStatuses)
    .where(inArray(dormHealthStatuses.studentId, [...studentIds]));
  const byStudent: Record<string, DormHealthStatus> = {};
  for (const row of kept) byStudent[row.studentId] = row.status;
  return byStudent;
}
