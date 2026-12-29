import { eq, or, type SQL, sql } from "drizzle-orm";
import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormDamageReports } from "@/db/schema";
import { readStudentDorm } from "./student-dorm";

/**
 * The damage reports an account may see: those of every dorm, or those
 * of the dorm its student lives in on `day` and those it sent itself.
 * Null for an account that may see none.
 */
export async function damageReach(
  db: Database,
  account: AccountForAccess,
  day: string,
): Promise<SQL | null> {
  if (!may(account.roles, "view_dorm_damage")) return null;
  if (may(account.roles, "view_all_dorm_damage")) return sql`true`;
  const { studentId } = account;
  if (studentId === null) return null;
  const own = eq(dormDamageReports.reportedBy, studentId);
  const dorm = await readStudentDorm(db, studentId, day);
  if (dorm === null) return own;
  return or(own, eq(dormDamageReports.dorm, dorm)) ?? own;
}
