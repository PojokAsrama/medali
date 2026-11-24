import { inArray, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, students } from "@/db/schema";
import type { DormHealthParams } from "./dorm-health-address";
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

/** The students the filter "Status" lets through: with that status, or with none for "Belum diisi". */
export function statusFilterSql(
  status: DormHealthParams["status"],
): SQL | undefined {
  if (status === "all") return undefined;
  const kept = sql`select 1 from ${dormHealthStatuses}
    where ${dormHealthStatuses.studentId} = ${students.id}`;
  if (status === "none") return sql`not exists (${kept})`;
  return sql`exists (${kept} and ${dormHealthStatuses.status} = ${status})`;
}

const RECOVERED: DormHealthStatus = "recovered";

/** The students whose status is not Sembuh, those with none yet among them. */
export function notRecoveredSql(): SQL {
  return sql`not exists (select 1 from ${dormHealthStatuses}
    where ${dormHealthStatuses.studentId} = ${students.id}
      and ${dormHealthStatuses.status} = ${RECOVERED})`;
}
