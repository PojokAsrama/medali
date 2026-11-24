import { and } from "drizzle-orm";
import { type AccountForAccess, may, rowLimitForAction } from "@/auth/access";
import type { Database } from "@/db/connect";
import type { FitnessLimits } from "@/health-notes/fitness-ids";
import {
  readSickPage,
  type SickPage,
  sickParts,
} from "@/health-notes/sick-list";
import { residentsIn } from "./dorm-health";
import type { DormHealthStatus } from "./dorm-health-status-ids";
import { notRecoveredSql, readStatusesOf } from "./dorm-health-statuses";

/** "Mahasiswa asrama yang sedang sakit": one page, with each row's status. */
export interface SickNow extends SickPage {
  /** "Status" of the residents on the page, by student; none yet is left out. */
  statuses: Record<string, DormHealthStatus>;
}

/**
 * One page of the residents the list of Kesehatan holds whose status is
 * not Sembuh, among those the right to names lets the account see, the
 * heaviest category first, then by name. Null, with nothing read, for an
 * account without that right.
 */
export async function readSickNow(
  db: Database,
  account: AccountForAccess,
  limits: FitnessLimits,
  dormCohorts: number[],
  page: number,
): Promise<SickNow | null> {
  const action = "view_dorm_dashboard_physical_names";
  if (!may(account.roles, action)) return null;
  const parts = sickParts(db, limits, dormCohorts);
  const seen = residentsIn(parts, rowLimitForAction(account, action));
  const where = and(seen, parts.listed, notRecoveredSql());
  const found = await readSickPage(db, parts, where, limits, page);
  const statuses = await readStatusesOf(
    db,
    found.rows.map((row) => row.id),
  );
  return { ...found, statuses };
}
