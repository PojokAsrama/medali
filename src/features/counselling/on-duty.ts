import { and, eq, isNull, sql } from "drizzle-orm";
import { weekdayOf } from "@/academic-periods/weekdays";
import type { Database } from "@/db/connect";
import { accountRoles, accounts, counsellorDuties } from "@/db/schema";

/**
 * Whether the account holds the role Konselor now and is on duty on the
 * weekday of the day, as Kepala Unit set it on "Konselor yang bertugas".
 */
export async function isOnDuty(
  db: Database,
  accountId: string,
  day: string,
): Promise<boolean> {
  const [found] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .innerJoin(
      accountRoles,
      and(
        eq(accountRoles.accountId, accounts.id),
        eq(accountRoles.role, "counsellor"),
      ),
    )
    .innerJoin(counsellorDuties, eq(counsellorDuties.accountId, accounts.id))
    .where(
      and(
        eq(accounts.id, accountId),
        isNull(accounts.deletedAt),
        sql`${weekdayOf(day)}::smallint = any(${counsellorDuties.days})`,
      ),
    );
  return found !== undefined;
}
