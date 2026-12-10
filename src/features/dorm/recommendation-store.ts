import { asc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { accounts, dormLeaveRecommendations } from "@/db/schema";
import { shownMoment } from "@/ui/day";
import type { RecommendationWords } from "./leave-card";

/**
 * The recommendations of each of these requests that has one, by the id
 * of its request, the first first, with who made them. One read.
 */
export async function readRecommendations(
  db: Database,
  leaveIds: string[],
): Promise<Map<string, RecommendationWords[]>> {
  const found = new Map<string, RecommendationWords[]>();
  if (leaveIds.length === 0) return found;
  const rows = await db
    .select({
      leaveId: dormLeaveRecommendations.leaveId,
      reviewer: dormLeaveRecommendations.reviewer,
      by: accounts.name,
      at: dormLeaveRecommendations.recommendedAt,
      note: dormLeaveRecommendations.note,
    })
    .from(dormLeaveRecommendations)
    .innerJoin(
      accounts,
      eq(accounts.id, dormLeaveRecommendations.recommendedBy),
    )
    .where(inArray(dormLeaveRecommendations.leaveId, leaveIds))
    .orderBy(
      asc(dormLeaveRecommendations.recommendedAt),
      asc(dormLeaveRecommendations.reviewer),
    );
  for (const { leaveId, at, ...rest } of rows) {
    const words = { ...rest, at: shownMoment(at) };
    found.set(leaveId, [...(found.get(leaveId) ?? []), words]);
  }
  return found;
}
