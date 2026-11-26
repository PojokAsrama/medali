import { eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormDepartureReports } from "@/db/schema";

/*
 * What reporting out of the dorm and the screens that show it share.
 */

export type StoredDeparture = typeof dormDepartureReports.$inferSelect;

/** The report of leaving of a leave, or undefined while there is none. */
export async function readDeparture(
  db: Database,
  leaveId: string,
): Promise<StoredDeparture | undefined> {
  const [found] = await db
    .select()
    .from(dormDepartureReports)
    .where(eq(dormDepartureReports.leaveId, leaveId));
  return found;
}

/** The report of leaving of each of these leaves that has one, by the id of its leave. One read. */
export async function readDepartures(
  db: Database,
  leaveIds: string[],
): Promise<Map<string, StoredDeparture>> {
  if (leaveIds.length === 0) return new Map();
  const rows = await db
    .select()
    .from(dormDepartureReports)
    .where(inArray(dormDepartureReports.leaveId, leaveIds));
  return new Map(rows.map((row) => [row.leaveId, row]));
}
