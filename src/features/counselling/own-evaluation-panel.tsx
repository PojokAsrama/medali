import type { AccountForAccess } from "@/auth/access";
import { database } from "@/db/database";
import { readOwnEvaluation } from "./own-evaluation";
import { OwnEvaluationCard } from "./own-evaluation-card";

/**
 * "Evaluasi Penyelenggaraan Konseling" of the student of the account, for
 * Profil saya. An account without the right gets nothing at all.
 */
export async function OwnEvaluationPanel({
  account,
}: {
  account: AccountForAccess;
}) {
  const asked = await readOwnEvaluation(database(), account);
  return <OwnEvaluationCard asked={asked} />;
}
