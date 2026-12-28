import { asc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, dormLeaveExtensions } from "@/db/schema";
import { shownMoment } from "@/ui/day";
import type { ExtensionWords } from "./leave-card";

/**
 * The extensions of each of these leaves that has one, by the id of its
 * leave, the first first, with who made them and why. One read.
 */
export async function readExtensions(
  db: Database,
  leaveIds: string[],
): Promise<Map<string, ExtensionWords[]>> {
  const found = new Map<string, ExtensionWords[]>();
  if (leaveIds.length === 0) return found;
  const rows = await db
    .select({
      id: dormLeaveExtensions.id,
      leaveId: dormLeaveExtensions.leaveId,
      from: dormLeaveExtensions.previousEndsAt,
      to: dormLeaveExtensions.newEndsAt,
      by: accounts.name,
      at: dormLeaveExtensions.extendedAt,
      reason: dormLeaveExtensions.reason,
    })
    .from(dormLeaveExtensions)
    .innerJoin(accounts, eq(accounts.id, dormLeaveExtensions.extendedBy))
    .where(inArray(dormLeaveExtensions.leaveId, leaveIds))
    .orderBy(asc(dormLeaveExtensions.newEndsAt));
  for (const { leaveId, from, to, at, ...rest } of rows) {
    const words = {
      ...rest,
      from: shownMoment(from),
      to: shownMoment(to),
      at: shownMoment(at),
    };
    found.set(leaveId, [...(found.get(leaveId) ?? []), words]);
  }
  return found;
}

/**
 * The return time each of these leaves was approved with, as the screens
 * show it, by the id of its leave, for those that were extended. Neither
 * who extended it nor why is read, as the resident is shown this.
 */
export async function readFirstEnds(
  db: Database,
  leaveIds: string[],
): Promise<Map<string, string>> {
  if (leaveIds.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([dormLeaveExtensions.leaveId], {
      leaveId: dormLeaveExtensions.leaveId,
      from: dormLeaveExtensions.previousEndsAt,
    })
    .from(dormLeaveExtensions)
    .where(inArray(dormLeaveExtensions.leaveId, leaveIds))
    .orderBy(dormLeaveExtensions.leaveId, asc(dormLeaveExtensions.newEndsAt));
  return new Map(rows.map((row) => [row.leaveId, shownMoment(row.from)]));
}
