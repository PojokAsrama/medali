import { endSessionsOf } from "@/auth/sessions";
import type { Database } from "@/db/connect";
import { emailChanges } from "@/db/schema";
import { turnOffPhonesOf } from "@/notifications/phones";
import { emailChangeOf } from "./email-change";

/**
 * Logs that the address of a student's account went from `before` to
 * `after`, as the work of the account `by`, once the account holds it.
 * When the address they sign in with is changed or taken away, their open
 * sign-ins end at once, so whoever signed in with the old address is
 * asked to sign in again, and gets no notifications any more. Nothing happens when the address is the same.
 */
export async function recordEmailChange(
  db: Database,
  accountId: string,
  before: string | null,
  after: string | null,
  by: string,
): Promise<void> {
  const change = emailChangeOf(before, after);
  if (!change) return;
  await db.insert(emailChanges).values({ accountId, changedBy: by, ...change });
  if (change.action === "added") return;
  await endSessionsOf(db, accountId);
  await turnOffPhonesOf(db, accountId);
}
