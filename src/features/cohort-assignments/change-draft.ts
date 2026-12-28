import type { Database } from "@/db/connect";
import type { Parsed } from "@/parsed";
import type { ChangeAction } from "./assignment-steps";
import type { DraftKey } from "./draft-change-input";
import { NO_REGROUPING } from "./refusals";
import { hasGroupsToRegroup } from "./regroup-rounds";
import { type StepActor, type StepWork, takeStep } from "./take-step";

export type DraftActor = StepActor;

/**
 * Saves one change to a draft, and nothing when the change is refused.
 * Refused for a role that may not prepare a penetapan, for a Tahapan
 * without groups or with fixed ones, for a regrouping whose old groups
 * are not chosen, and for a change made from an older
 * draft. A saved change raises the version of the draft, makes a
 * cancelled one a draft again and adds a line to "Riwayat proses": "Menyimpan
 * draf", or `line` when one is given.
 */
export function changeDraft<T>(
  db: Database,
  actor: DraftActor,
  key: DraftKey,
  change: StepWork<T>,
  line?: ChangeAction,
): Promise<Parsed<T>> {
  const work: StepWork<T> = async (tx, stored) => {
    const isChoosing = line === "old_groups_chosen";
    const isOpen = isChoosing || (await hasGroupsToRegroup(tx, key));
    return isOpen ? change(tx, stored) : NO_REGROUPING;
  };
  return takeStep(db, actor, key, "save", work, line);
}
