import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentGroups } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { changeDraft, type DraftActor } from "./change-draft";
import type { RenameInput } from "./draft-change-input";
import { nameProblem } from "./group-name";
import { GROUP_NOT_IN_DRAFT } from "./refusals";
import { readAssignment } from "./stored-assignment";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";

/**
 * "Ubah nama": gives a group of a draft the name it is shown by from now
 * on, in place of its code. Refused for a group that is not of the draft
 * and for a name that may not be given; see `nameProblem`. Adds "Mengubah
 * nama kelompok" to "Riwayat proses".
 */
export function renameDraftGroup(
  db: Database,
  actor: DraftActor,
  input: RenameInput,
): Promise<Parsed<null>> {
  const { groupId } = input;
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      const draft = await readAssignment(tx, EVERY_ROW, stored.cohortYear);
      const groups = draft?.groups ?? [];
      if (!groups.some((group) => group.id === groupId)) {
        return GROUP_NOT_IN_DRAFT;
      }
      const taken = await readTakenNames(
        tx,
        stored.cohortYear,
        groups,
        groupId,
      );
      const problem = nameProblem(input.name, taken);
      if (problem !== null) return { ok: false, error: problem };
      await tx
        .update(cohortAssignmentGroups)
        .set({ name: input.name.trim() })
        .where(eq(cohortAssignmentGroups.id, groupId));
      return { ok: true, value: null };
    },
    "group_renamed",
  );
}
