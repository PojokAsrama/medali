import { and, count, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { mentoringMeetings } from "@/db/schema";

/**
 * How many meetings of the period each group has filled in. A group with
 * none is not in the answer.
 */
export async function readFilledMeetings(
  db: Database,
  groupIds: readonly string[],
  periodId: string,
): Promise<Map<string, number>> {
  const rows = await db
    .select({ groupId: mentoringMeetings.groupId, filled: count() })
    .from(mentoringMeetings)
    .where(
      and(
        inArray(mentoringMeetings.groupId, [...groupIds]),
        eq(mentoringMeetings.periodId, periodId),
      ),
    )
    .groupBy(mentoringMeetings.groupId);
  return new Map(rows.map((row) => [row.groupId, row.filled]));
}
