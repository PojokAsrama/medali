import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentGroups } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { changeDraft, type DraftActor } from "./change-draft";
import type { GroupKey } from "./draft-change-input";
import { dropLeftMembers } from "./dropped-members";
import { GROUP_NOT_IN_DRAFT, STILL_HAS_MEMBERS } from "./refusals";
import { readAssignment } from "./stored-assignment";
import { EVERY_ROW } from "./visible-assignments";

/**
 * "Hapus": takes a group of a draft out of it, with the mentor chosen for
 * it. Refused for a group that is not of the draft and for one that still
 * has members. The students who left the draft are taken out of every
 * group first, as each save does, so they hold no group back. Adds
 * "Menghapus kelompok" to "Riwayat proses".
 */
export function deleteDraftGroup(
  db: Database,
  actor: DraftActor,
  input: GroupKey,
): Promise<Parsed<null>> {
  const { groupId } = input;
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      const draft = await readAssignment(tx, EVERY_ROW, stored.cohortYear);
      const group = draft?.groups.find((one) => one.id === groupId);
      if (!group) return GROUP_NOT_IN_DRAFT;
      if (group.members.length > 0) return STILL_HAS_MEMBERS;
      await dropLeftMembers(tx, stored.id, actor.id);
      await tx
        .delete(cohortAssignmentGroups)
        .where(eq(cohortAssignmentGroups.id, groupId));
      return { ok: true, value: null };
    },
    "group_deleted",
  );
}
