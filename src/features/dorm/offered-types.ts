import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormViolationTypes } from "@/db/schema";
import type { OfferedType } from "./violation-draft";
import { readViolationTypes } from "./violation-types";

/** A type of the list as a violation keeps it: its name and its points now. */
export interface KeptType {
  name: string;
  points: number;
}

/**
 * Those of the types that are on, by key, read in the transaction that
 * keeps them. Their rows stay locked until it ends, so a type switched
 * off or changed at the same moment waits, or is read as it is after.
 */
export async function offeredTypes(
  tx: Database,
  ids: string[],
): Promise<Map<string, KeptType>> {
  if (ids.length === 0) return new Map();
  const found = await tx
    .select({
      id: dormViolationTypes.id,
      name: dormViolationTypes.name,
      points: dormViolationTypes.points,
    })
    .from(dormViolationTypes)
    .where(
      and(
        inArray(dormViolationTypes.id, ids),
        eq(dormViolationTypes.active, true),
      ),
    )
    .for("share");
  return new Map(found.map(({ id, ...type }) => [id, type]));
}

/** The types that are on, with only what a list to pick from shows. */
export async function readOfferedTypes(db: Database): Promise<OfferedType[]> {
  const types = await readViolationTypes(db, true);
  return types.map(({ id, name, points }) => ({ id, name, points }));
}
