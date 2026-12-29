import type { Database } from "@/db/connect";
import { holdGroups } from "@/mentoring/leave-other-stage-groups";
import type { Parsed } from "@/parsed";
import { cancelRegrouping } from "./cancel-regrouping";
import type { DraftKey } from "./draft-change-input";
import { endLiveGroups, readDraftIdsByLiveId } from "./end-live-groups";
import { regroupedLater } from "./later-regrouping";
import { type StepActor, takeStep } from "./take-step";

/**
 * "Batalkan penetapan": cancels the fixed penetapan of an angkatan, at any
 * time. Its groups in force are ended and its students go back to having
 * no group, in one transaction. The groups stay as a draft, with the
 * mentor and the members each group had at that moment, to be
 * changed, submitted and fixed again. Refused for
 * any role but one that may fix, for an angkatan that is not fixed, and
 * for a cancel sent from an older version.
 */
export function cancelAssignment(
  db: Database,
  actor: StepActor,
  key: DraftKey,
): Promise<Parsed<null>> {
  if (key.round > 0) return cancelRegrouping(db, actor, key);
  return takeStep(db, actor, key, "cancel", async (tx, stored) => {
    const liveIds = [...(await readDraftIdsByLiveId(tx, stored.id)).keys()];
    // Before the look at the regroupings: one that is being fixed holds
    // the groups it forms anew.
    await holdGroups(tx, liveIds);
    const refused = await regroupedLater(tx, liveIds);
    if (refused !== null) return refused;
    await endLiveGroups(tx, stored.id, actor.id);
    return { ok: true, value: null };
  });
}
