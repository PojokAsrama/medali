import { asc, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { dormViolationChanges, dormViolations } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { Parsed } from "@/parsed";

/*
 * What keeping a list of violations shares, recorded by hand or
 * scheduled from "Usulan otomatis".
 */

/** What a kept list tells the one who saved it. */
export interface SavedViolations {
  /** How many violations it kept. */
  count: number;
  announcedAt: Date;
}

export type StoredViolation = typeof dormViolations.$inferSelect;
export type NewViolation = typeof dormViolations.$inferInsert;

/**
 * Holds the key of a list until the transaction ends. Its rows share the
 * key, which no rule of the table keeps once: without this, a list sent
 * twice at the same moment would find no row of the other and be kept
 * twice.
 */
export async function lockListKey(tx: Database, key: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/**
 * Lets "Jadwalkan" and a violation file in one at a time, until the
 * transaction ends, so the two never keep the same absence at once.
 */
export async function lockAbsences(tx: Database): Promise<void> {
  await lockListKey(tx, "dorm_violation_absences");
}

/** The violations kept under a key, the earliest entered first. */
export async function keptUnder(
  tx: Database,
  key: string,
): Promise<StoredViolation[]> {
  return tx
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.batchId, key))
    .orderBy(asc(dormViolations.enteredAt));
}

/** What the rows of one list answer, when they are saved and when sent again. */
export function answerOf(
  rows: { announcedAt: Date }[],
): Parsed<SavedViolations> {
  const announcedAt = rows[0]?.announcedAt ?? new Date(0);
  return { ok: true, value: { count: rows.length, announcedAt } };
}

/** Keeps the violations as the work of the actor, with a line in the log for each. */
export async function addViolations(
  tx: Database,
  actorId: string,
  values: NewViolation[],
): Promise<void> {
  const added = await tx
    .insert(dormViolations)
    .values(values)
    .returning({ id: dormViolations.id });
  await tx.insert(dormViolationChanges).values(
    added.map(({ id }) => ({
      violationId: id,
      changedBy: actorId,
      changedAt: WRITTEN_NOW,
      action: "entered" as const,
    })),
  );
}
