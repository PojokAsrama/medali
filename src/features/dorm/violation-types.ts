import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { versionOf } from "@/db/row-version";
import { dormViolationTypes } from "@/db/schema";
import type { ViolationTypeRow } from "./violation-type-row";

/**
 * The list "Jenis pelanggaran", by level from Terlambat to Berat, then in
 * the order the types were added. Only the types that are on when
 * `onlyActive` is set, as the form of a violation offers them.
 */
export async function readViolationTypes(
  db: Database,
  onlyActive = false,
): Promise<ViolationTypeRow[]> {
  const rows = await db
    .select()
    .from(dormViolationTypes)
    .where(onlyActive ? eq(dormViolationTypes.active, true) : undefined)
    .orderBy(asc(dormViolationTypes.level), asc(dormViolationTypes.position));
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    level: row.level,
    points: row.points,
    followUp: row.followUp,
    active: row.active,
    version: versionOf(row.changedAt),
  }));
}
