import { and, eq } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { counsellingEvaluations, counsellingSessions } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { checkEvaluation } from "./evaluation-check";
import {
  EVALUATION_ALREADY_SENT,
  EVALUATION_NOT_ALLOWED,
} from "./evaluation-words";

/** What "Kirim evaluasi" sends. Nothing of it is trusted. */
export interface SentEvaluation {
  sessionId: unknown;
  scores: unknown;
  suggestion: unknown;
}

const NOT_ALLOWED = { ok: false, error: EVALUATION_NOT_ALLOWED } as const;

/** The fields of what was sent: none of something that is no object. */
function fieldsOf(sent: unknown): Partial<SentEvaluation> {
  if (typeof sent !== "object" || sent === null) return {};
  return sent;
}

/** Whether the session is the student's own and asks for an evaluation. */
async function asksOf(
  db: Database,
  sessionId: string,
  studentId: string,
): Promise<boolean> {
  const [found] = await db
    .select({ id: counsellingSessions.id })
    .from(counsellingSessions)
    .where(
      and(
        eq(counsellingSessions.id, sessionId),
        eq(counsellingSessions.studentId, studentId),
        eq(counsellingSessions.asksEvaluation, true),
      ),
    );
  return found !== undefined;
}

/**
 * "Kirim evaluasi" of the signed-in student, for their own session only:
 * kept once, and never changed after. Refused, keeping nothing, for a
 * statement unanswered, Saran/Masukan empty or longer than 500 words, a
 * session that is not the student's or asks for no evaluation, a session
 * already evaluated, and any role without the right.
 */
export async function sendEvaluation(
  db: Database,
  actor: AccountForAccess,
  sentFromBrowser: unknown,
  now: Date = new Date(),
): Promise<Parsed<{ sentAt: Date }>> {
  if (!may(actor.roles, "evaluate_own_counselling")) return NOT_ALLOWED;
  const { studentId } = actor;
  if (studentId === null) return NOT_ALLOWED;
  const sent = fieldsOf(sentFromBrowser);
  const checked = checkEvaluation(sent.scores, sent.suggestion);
  if (!checked.ok) return checked;
  // The database refuses to compare its ids with a text of another shape.
  if (!isUuid(sent.sessionId)) return NOT_ALLOWED;
  const sessionId = sent.sessionId as string;
  if (!(await asksOf(db, sessionId, studentId))) return NOT_ALLOWED;
  // A second send, also one at the same moment, adds nothing.
  const added = await db
    .insert(counsellingEvaluations)
    .values({ sessionId, ...checked.value, sentAt: now })
    .onConflictDoNothing()
    .returning({ id: counsellingEvaluations.id });
  if (added.length === 0) return { ok: false, error: EVALUATION_ALREADY_SENT };
  return { ok: true, value: { sentAt: now } };
}
