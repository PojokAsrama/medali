import { and, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { daysAfter } from "@/academic-periods/days-after";
import type { Database } from "./connect";
import { dormKapingMemberships } from "./schema";
import { WRITTEN_NOW } from "./written-now";

const memberships = dormKapingMemberships;

/**
 * Takes students who stopped being kakak pendamping out of their team
 * from the day after `today` on: what was planned later is replaced, and
 * today and the days before keep the team they had. Run in the
 * transaction that ends the duty.
 */
export async function endKapingMemberships(
  db: Database,
  studentIds: readonly string[],
  today: string,
): Promise<void> {
  if (studentIds.length === 0) return;
  const inForce = and(
    inArray(memberships.studentId, [...studentIds]),
    isNull(memberships.replacedAt),
  );
  await db
    .update(memberships)
    .set({ replacedAt: WRITTEN_NOW })
    .where(and(inForce, gt(memberships.startsOn, today)));
  const standing = await db
    .selectDistinctOn([memberships.studentId], {
      studentId: memberships.studentId,
      group: memberships.group,
    })
    .from(memberships)
    .where(and(inForce, lte(memberships.startsOn, today)))
    .orderBy(memberships.studentId, sql`${memberships.startsOn} desc`);
  const ending = standing.filter(({ group }) => group !== null);
  if (ending.length === 0) return;
  await db.insert(memberships).values(
    ending.map(({ studentId }) => ({
      studentId,
      startsOn: daysAfter(today, 1),
      group: null,
    })),
  );
}
