import { type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { students } from "@/db/schema";
import type { DormId } from "./dorms";
import { type DormDay, dormInSql, livesInAny } from "./resident-condition";

/**
 * The residents of some dorms, found once by the dorm rule, so that the
 * reads that count them need not work the rule out again.
 */
export interface FoundResidents {
  /** Whether a student row is one of them, for the `where` of a read. */
  among: SQL;
  /** The dorm a student row of them lives in; null for any other student. */
  dorm: SQL<DormId | null>;
}

interface Resident {
  id: string;
  dorm: DormId | null;
}

function idsIn(ids: readonly string[]): SQL {
  return sql`${students.id} = any(${sql.param(ids)}::uuid[])`;
}

function idsByDorm(residents: readonly Resident[]): Map<DormId, string[]> {
  const byDorm = new Map<DormId, string[]>();
  for (const { id, dorm } of residents) {
    if (dorm === null) continue;
    const ids = byDorm.get(dorm);
    if (ids === undefined) byDorm.set(dorm, [id]);
    else ids.push(id);
  }
  return byDorm;
}

function dormOfFound(byDorm: Map<DormId, string[]>): SQL<DormId | null> {
  if (byDorm.size === 0) return sql<DormId | null>`null::dorm`;
  const branches = [...byDorm].map(
    ([dorm, ids]) => sql`when ${idsIn(ids)} then ${dorm}`,
  );
  return sql<DormId | null>`(case ${sql.join(branches, sql` `)} end)::dorm`;
}

/** The residents found, as conditions on a student row. */
export function foundResidentsOf(
  residents: readonly Resident[],
): FoundResidents {
  const byDorm = idsByDorm(residents);
  const ids = [...byDorm.values()].flat();
  return {
    among: ids.length === 0 ? sql`false` : idsIn(ids),
    dorm: dormOfFound(byDorm),
  };
}

/**
 * The students who live in any of the dorms on the day, each with their
 * dorm, in one question to the database: the only one that works the
 * dorm rule out.
 */
export async function findResidents(
  db: Database,
  dorms: readonly DormId[],
  dormDay: DormDay,
): Promise<FoundResidents> {
  if (dorms.length === 0) return foundResidentsOf([]);
  const residents = await db
    .select({ id: students.id, dorm: dormInSql(dormDay) })
    .from(students)
    .where(livesInAny(dorms, dormDay));
  return foundResidentsOf(residents);
}
