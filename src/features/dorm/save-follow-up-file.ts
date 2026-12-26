import { type AccountForAccess, may } from "@/auth/access";
import type { Database } from "@/db/connect";
import { dormFollowUpMarks, dormViolationChanges } from "@/db/schema";
import { WRITTEN_NOW } from "@/db/written-now";
import type { SentFile } from "@/files/file-check";
import type { Parsed } from "@/parsed";
import type { ReadyFollowUpRow } from "./follow-up-file";
import { checkFollowUpFile } from "./follow-up-file-check";
import { NOTHING_TO_SAVE } from "./save-violation-file";
import { NOT_ALLOWED_TO_UPLOAD } from "./violation-file-check";

/**
 * Marks the violations of the ready rows. One another upload marked
 * meanwhile keeps its first mark and gets no second line in the log.
 */
async function addMarks(
  tx: Database,
  actor: AccountForAccess,
  ready: ReadyFollowUpRow[],
  now: Date,
): Promise<number> {
  const added = await tx
    .insert(dormFollowUpMarks)
    .values(
      ready.map((row) => ({
        violationId: row.violationId,
        heldDay: row.heldDay,
        enteredBy: actor.id,
        enteredAt: now,
      })),
    )
    .onConflictDoNothing({ target: dormFollowUpMarks.violationId })
    .returning({ violationId: dormFollowUpMarks.violationId });
  if (added.length === 0) return 0;
  await tx.insert(dormViolationChanges).values(
    added.map(({ violationId }) => ({
      violationId,
      changedBy: actor.id,
      changedAt: WRITTEN_NOW,
      action: "follow_up_missed" as const,
    })),
  );
  return added.length;
}

/**
 * "Simpan (n) baris" of the weekly follow-up file: marks each violation
 * of a ready row "Belum dilaksanakan" with the day it was held, who
 * uploaded it and when, and a line in the log. Nothing else of the
 * violation changes. The file is read and checked again here: what the
 * screen showed is not trusted. A file sent twice marks nothing twice.
 * Refused for a role other than BAM - KI and BAM - Kabid Sisfo, and for
 * a file with no row to save. Gives back how many were marked.
 */
export async function saveFollowUpFile(
  db: Database,
  actor: AccountForAccess,
  file: SentFile,
  now: Date = new Date(),
): Promise<Parsed<number>> {
  if (!may(actor.roles, "upload_dorm_violation_files")) {
    return NOT_ALLOWED_TO_UPLOAD;
  }
  return db.transaction(async (tx) => {
    const rows = await checkFollowUpFile(tx, actor, file, now);
    if (!rows.ok) return rows;
    const { ready } = rows.value;
    if (ready.length === 0) return NOTHING_TO_SAVE;
    const marked = await addMarks(tx, actor, ready, now);
    if (marked === 0) return NOTHING_TO_SAVE;
    return { ok: true, value: marked };
  });
}
