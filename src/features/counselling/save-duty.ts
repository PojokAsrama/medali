import { and, eq, isNull } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { accountRoles, accounts, counsellorDuties } from "@/db/schema";
import { type DutyDay, inDayOrder, isDutyDay } from "./duty-days";
import {
  DAYS_NOT_VALID,
  DUTY_CHANGED_SINCE,
  DUTY_NOT_ALLOWED,
  dutySaved,
  NOT_A_COUNSELLOR,
} from "./duty-words";

/** What "Simpan" of a Konselor gives back: nothing is saved on a refusal. */
export type DutyOutcome =
  | { kind: "kept"; done: string }
  | { kind: "refused"; error: string };

function refused(error: string): DutyOutcome {
  return { kind: "refused", error };
}

/** What "Simpan" sends, as it came from the browser. */
export interface DutySent {
  accountId: unknown;
  days: unknown;
  /** When the days the screen showed were changed, or null when never set. */
  seen: unknown;
}

/** The days sent, each a weekday, in their order; null for anything else. */
function readDays(days: unknown): DutyDay[] | null {
  if (!Array.isArray(days) || !days.every(isDutyDay)) return null;
  return inDayOrder(days);
}

/**
 * Locks the account, so of two saves of one Konselor at the same moment
 * the second waits and then finds the first. Its name when it holds the
 * role Konselor now; null otherwise.
 */
async function lockedCounsellor(
  tx: Database,
  accountId: string,
): Promise<string | null> {
  const [found] = await tx
    .select({ name: accounts.name })
    .from(accounts)
    .innerJoin(
      accountRoles,
      and(
        eq(accountRoles.accountId, accounts.id),
        eq(accountRoles.role, "counsellor"),
      ),
    )
    .where(and(eq(accounts.id, accountId), isNull(accounts.deletedAt)))
    .for("no key update", { of: accounts });
  return found?.name ?? null;
}

/** When the days kept were changed, as the screen sends it back; null when never set. */
async function keptChange(tx: Database, accountId: string) {
  const [kept] = await tx
    .select({ changedAt: counsellorDuties.changedAt })
    .from(counsellorDuties)
    .where(eq(counsellorDuties.accountId, accountId));
  return kept ? kept.changedAt.toISOString() : null;
}

/**
 * Keeps the weekdays a Konselor is on duty, as set by Kepala Unit, with
 * who set them and when. Refused, saving nothing, for an account without
 * the right, for days that are not Senin to Jumat, for an account that
 * is not a Konselor now, and when a colleague saved the same Konselor
 * after the screen was drawn.
 */
export async function saveDuty(
  db: Database,
  actor: AccountForAccess,
  sent: DutySent,
  now: Date = new Date(),
): Promise<DutyOutcome> {
  if (!may(actor.roles, "set_counsellor_duty"))
    return refused(DUTY_NOT_ALLOWED);
  const days = readDays(sent.days);
  if (days === null) return refused(DAYS_NOT_VALID);
  const { accountId, seen } = sent;
  if (typeof accountId !== "string" || !isUuid(accountId)) {
    return refused(NOT_A_COUNSELLOR);
  }
  if (seen !== null && typeof seen !== "string") {
    return refused(DUTY_CHANGED_SINCE);
  }
  return db.transaction(async (tx) => {
    const name = await lockedCounsellor(tx, accountId);
    if (name === null) return refused(NOT_A_COUNSELLOR);
    if ((await keptChange(tx, accountId)) !== seen) {
      return refused(DUTY_CHANGED_SINCE);
    }
    const change = { days, changedBy: actor.id, changedAt: now };
    await tx
      .insert(counsellorDuties)
      .values({ accountId, ...change })
      .onConflictDoUpdate({ target: counsellorDuties.accountId, set: change });
    return { kind: "kept", done: dutySaved(name) } satisfies DutyOutcome;
  });
}
