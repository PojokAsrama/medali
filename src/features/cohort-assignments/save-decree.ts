import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignments } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { readCompleteDraft } from "./complete-draft";
import type { Decree, DecreeInput } from "./decree-input";
import { type StepActor, takeStep } from "./take-step";

const SAVED = { ok: true, value: null } as const;

/** Writes what "4. Penetapan" was filled in with on a penetapan. */
export async function writeDecree(
  tx: Database,
  assignmentId: string,
  decree: Decree,
): Promise<void> {
  await tx
    .update(cohortAssignments)
    .set({
      decreeNumber: decree.decreeNumber,
      effectiveOn: decree.effectiveOn,
      reason: decree.reason ?? null,
    })
    .where(eq(cohortAssignments.id, assignmentId));
}

/** "Simpan draf": saves the number and the day, and submits nothing. */
export function saveDecree(
  db: Database,
  actor: StepActor,
  input: DecreeInput,
): Promise<Parsed<null>> {
  return takeStep(db, actor, input, "save", async (tx, stored) => {
    await writeDecree(tx, stored.id, input);
    return SAVED;
  });
}

/**
 * "Ajukan ke Kepala UPK": saves the number and the day and makes the
 * draft Diajukan. A draft that is not complete (see `readCompleteDraft`)
 * is refused and stays as it was.
 */
export function submitDraft(
  db: Database,
  actor: StepActor,
  input: DecreeInput,
): Promise<Parsed<null>> {
  return takeStep(db, actor, input, "submit", async (tx, stored) => {
    const draft = await readCompleteDraft(tx, input);
    if (!draft.ok) return draft;
    await writeDecree(tx, stored.id, input);
    return SAVED;
  });
}
