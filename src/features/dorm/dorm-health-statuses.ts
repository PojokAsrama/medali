import { and, inArray, isNull, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormHealthStatuses, students } from "@/db/schema";
import type { DormHealthParams } from "./dorm-health-address";
import type { DormHealthStatus } from "./dorm-health-status-ids";

/**
 * The statuses of these students, by student; a student with none yet,
 * or whose status was removed, is left out. The caller decides whose rows the account may read.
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
    .where(
      and(
        inArray(dormHealthStatuses.studentId, [...studentIds]),
        isNull(dormHealthStatuses.removedAt),
      ),
    );
  const byStudent: Record<string, DormHealthStatus> = {};
  for (const row of kept) byStudent[row.studentId] = row.status;
  return byStudent;
}

/** A student's status not removed, for an exists() on the students. */
const KEPT_STATUS = sql`select 1 from ${dormHealthStatuses}
  where ${dormHealthStatuses.studentId} = ${students.id}
    and ${dormHealthStatuses.removedAt} is null`;

/** The students still cared for: with a status other than Sembuh. */
export function inCareSql(): SQL {
  return sql`exists (${KEPT_STATUS} and ${dormHealthStatuses.status} <> 'recovered')`;
}

/**
 * The students the filter "Status" lets through: with that status, or
 * with none for "Belum diisi", a removed status counting as none.
 */
export function statusFilterSql(
  status: DormHealthParams["status"],
): SQL | undefined {
  if (status === "all") return undefined;
  if (status === "none") return sql`not exists (${KEPT_STATUS})`;
  return sql`exists (${KEPT_STATUS} and ${dormHealthStatuses.status} = ${status})`;
}
