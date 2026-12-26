import { asc, eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import {
  dormFollowUpMarks,
  dormViolations,
  dormViolationUploads,
} from "@/db/schema";
import { addTestViolation } from "./test-violations";

/** Made-up violations from a file of BAM, and their marks, for the checks. */

/**
 * A TKS violation of a resident on a day, from a file of BAM under
 * `bamId`, added straight to the table. Gives back its key.
 */
export async function addFileViolation(
  db: Database,
  studentId: string,
  byId: string,
  day: string,
  bamId: string,
  more: Partial<typeof dormViolations.$inferInsert> = {},
): Promise<string> {
  const uploadId = crypto.randomUUID();
  await db.insert(dormViolationUploads).values({
    id: uploadId,
    fileName: "pelanggaran-uji.csv",
    fingerprint: "a".repeat(64),
    enteredBy: byId,
    enteredAt: new Date(`${day}T20:00:00+07:00`),
  });
  return addTestViolation(db, studentId, byId, day, {
    uploadId,
    bamId,
    punishment: "tks",
    ...more,
  });
}

/** The mark of a violation, added straight to the table, open unless `more` says so. */
export async function addTestMark(
  db: Database,
  violationId: string,
  byId: string,
  heldDay: string,
  more: Partial<typeof dormFollowUpMarks.$inferInsert> = {},
): Promise<void> {
  await db.insert(dormFollowUpMarks).values({
    violationId,
    heldDay,
    enteredBy: byId,
    enteredAt: new Date(`${heldDay}T20:00:00+07:00`),
    ...more,
  });
}

/** The marks of a violation. */
export function marksOf(db: Database, violationId: string) {
  return db
    .select()
    .from(dormFollowUpMarks)
    .where(eq(dormFollowUpMarks.violationId, violationId))
    .orderBy(asc(dormFollowUpMarks.enteredAt));
}

export async function violationById(db: Database, id: string) {
  const [row] = await db
    .select()
    .from(dormViolations)
    .where(eq(dormViolations.id, id));
  return row;
}
