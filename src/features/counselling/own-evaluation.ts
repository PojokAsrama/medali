import { and, asc, eq, isNull } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { counsellingEvaluations, counsellingSessions } from "@/db/schema";

/** The session "Evaluasi Penyelenggaraan Konseling" asks about. */
export interface AskedEvaluation {
  sessionId: string;
  /** The day the session was held. */
  day: string;
}

/**
 * The oldest session of the student of the account that asks for an
 * evaluation and has none yet, or null when there is none, and for an
 * account without the right. Only the student's own sessions are read:
 * which student is never asked from outside.
 */
export async function readOwnEvaluation(
  db: Database,
  account: AccountForAccess,
): Promise<AskedEvaluation | null> {
  if (!may(account.roles, "evaluate_own_counselling")) return null;
  const { studentId } = account;
  if (studentId === null) return null;
  const [oldest] = await db
    .select({ sessionId: counsellingSessions.id, day: counsellingSessions.day })
    .from(counsellingSessions)
    .leftJoin(
      counsellingEvaluations,
      eq(counsellingEvaluations.sessionId, counsellingSessions.id),
    )
    .where(
      and(
        eq(counsellingSessions.studentId, studentId),
        eq(counsellingSessions.asksEvaluation, true),
        isNull(counsellingEvaluations.id),
      ),
    )
    .orderBy(asc(counsellingSessions.day), asc(counsellingSessions.writtenAt))
    .limit(1);
  return oldest ?? null;
}
