import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { type Decider, decideWaiting, parsedDecision } from "./decide-return";
import type { Decided } from "./leave-messages";
import {
  CHECK_NOT_ALLOWED,
  type DecidedStatus,
  NO_CHECK_DECISION,
  REPORT_NOT_FOUND,
} from "./return-messages";

/** What "Setujui" and "Tolak" of BAM - KI make a report. */
const CHECK_DECISIONS: Record<string, DecidedStatus> = {
  approve: "verified",
  reject: "rejected",
};

/**
 * "Setujui" and "Tolak" of BAM - KI on a report that waits for BAM:
 * "Setujui" moves it on to Pengelola Asrama, as "Verifikasi" of BAM -
 * BPHK does, and "Tolak" rejects it with a note, which the resident sees
 * before sending a new photo. Refused for a role that may not check, BAM
 * - BPHK among them, for the account's own report, and for a report that
 * no longer waits.
 */
export async function checkReturn(
  db: Database,
  actor: Decider,
  reportId: string,
  decision: string,
  note: string,
): Promise<Decided<DecidedStatus>> {
  if (!may(actor.roles, "check_dorm_return")) return CHECK_NOT_ALLOWED;
  if (!isUuid(reportId)) return REPORT_NOT_FOUND;
  const sent = parsedDecision(
    CHECK_DECISIONS,
    decision,
    note,
    NO_CHECK_DECISION,
  );
  if (!sent.ok) return sent;
  return decideWaiting(db, actor, reportId, sent.value);
}
