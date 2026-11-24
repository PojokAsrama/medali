import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentMembers } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { placedByHand } from "./add-member";
import { changeDraft, type DraftActor } from "./change-draft";
import type { MoveInput } from "./draft-change-input";
import { GROUP_NOT_IN_DRAFT } from "./refusals";
import { readAssignment } from "./stored-assignment";
import { EVERY_ROW } from "./visible-assignments";

const NOT_IN_OTHER_GROUP = {
  ok: false,
  error:
    "Mahasiswa ini tidak ada pada kelompok lain di draf. Muat ulang halaman, lalu coba lagi.",
} as const;

/**
 * "Tambah anggota" and "Pindahkan ke…": moves a student of a group of
 * the draft to another of its groups, of any program studi or jalur. The groups and the student
 * are read here and never taken from the browser. A student added to a
 * group of another place keeps their own program studi and jalur of
 * now, so the check of the draft can tell later whether those changed.
 */
export function addDraftMember(
  db: Database,
  actor: DraftActor,
  move: MoveInput,
): Promise<Parsed<null>> {
  const { studentId, toGroupId } = move;
  return changeDraft(db, actor, move, async (tx, stored) => {
    const draft = await readAssignment(tx, EVERY_ROW, stored.cohortYear);
    const groups = draft?.groups ?? [];
    const to = groups.find((group) => group.id === toGroupId);
    if (!to) return GROUP_NOT_IN_DRAFT;
    const from = groups.find((group) =>
      group.members.some((member) => member.id === studentId),
    );
    const student = from?.members.find((member) => member.id === studentId);
    if (!from || !student || from.id === to.id) return NOT_IN_OTHER_GROUP;
    const placed = placedByHand(student, to);
    await tx
      .update(cohortAssignmentMembers)
      .set({
        groupId: to.id,
        placedStudyProgramId: placed?.studyProgramId ?? null,
        placedEntryPath: placed?.entryPath ?? null,
      })
      .where(eq(cohortAssignmentMembers.studentId, studentId));
    return { ok: true, value: null };
  });
}
