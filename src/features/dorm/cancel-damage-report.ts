import { and, eq } from "drizzle-orm";
import { may } from "@/auth/access";
import type { Account } from "@/auth/accounts";
import type { Database } from "@/db/connect";
import { isUuid } from "@/db/is-uuid";
import { dormDamageReports } from "@/db/schema";
import type { Parsed } from "@/parsed";
import {
  DAMAGE_CANCELLED,
  DAMAGE_CLOSED,
  DAMAGE_NOT_ALLOWED,
  DAMAGE_NOT_FOUND,
} from "./damage-words";

/**
 * Cancels an open report that was a mistake, by its reporter or by one
 * who may cancel any. Its row stays, with who and when.
 */
export async function cancelDamageReport(
  db: Database,
  actor: Pick<Account, "id" | "roles" | "studentId">,
  reportId: string,
  at: Date,
): Promise<Parsed<string>> {
  if (!isUuid(reportId)) return DAMAGE_NOT_FOUND;
  const [report] = await db
    .select({ reportedBy: dormDamageReports.reportedBy })
    .from(dormDamageReports)
    .where(eq(dormDamageReports.id, reportId));
  if (!report) return DAMAGE_NOT_FOUND;
  const isOwn =
    may(actor.roles, "report_dorm_damage") &&
    report.reportedBy === actor.studentId;
  if (!isOwn && !may(actor.roles, "cancel_any_dorm_damage")) {
    return DAMAGE_NOT_ALLOWED;
  }
  const cancelled = await db
    .update(dormDamageReports)
    .set({ status: "cancelled", cancelledBy: actor.id, cancelledAt: at })
    .where(
      and(
        eq(dormDamageReports.id, reportId),
        eq(dormDamageReports.status, "open"),
      ),
    )
    .returning({ id: dormDamageReports.id });
  if (cancelled.length === 0) return DAMAGE_CLOSED;
  return { ok: true, value: DAMAGE_CANCELLED };
}
