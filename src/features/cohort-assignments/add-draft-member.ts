import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignmentMembers } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { placedByHand } from "./add-member";
import { changeDraft, type DraftActor } from "./change-draft";
import type { MoveInput } from "./draft-change-input";
import { GROUP_NOT_IN_DRAFT, OTHER_COHORT } from "./refusals";
import { freeFromOtherDrafts } from "./replace-draft";
import { type DraftGroup, readAssignment } from "./stored-assignment";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const NOT_IN_OTHER_GROUP = {
  ok: false,
  error:
    "Mahasiswa ini tidak ada pada kelompok lain di draf. Muat ulang halaman, lalu coba lagi.",
} as const;

/**
 * A waiting student of the Tahapan who is in no group of the draft joins
 * the group. Refused for any other student in no group of the draft,
 * such as one of another Tahapan or one in a kelompok already.
 */
async function addOutsideStudent(
  tx: Database,
  stage: number,
  studentId: string,
  to: DraftGroup,
): Promise<Parsed<null>> {
  const waiting = await readWaitingStudents(tx, EVERY_ROW, stage);
  const student = waiting.find((one) => one.id === studentId);
  if (!student) return NOT_IN_OTHER_GROUP;
  if (student.cohortYear !== to.cohortYear) return OTHER_COHORT;
  const placed = placedByHand(student, to);
  await freeFromOtherDrafts(tx, [studentId]);
  await tx.insert(cohortAssignmentMembers).values({
    studentId,
    groupId: to.id,
    placedStudyProgramId: placed?.studyProgramId ?? null,
    placedEntryPath: placed?.entryPath ?? null,
  });
  return { ok: true, value: null };
}

/**
 * "Tambah anggota" and "Pindahkan ke…": moves a student of a group of
 * the draft to another of its groups, of any program studi or jalur, or
 * adds a waiting student of the Tahapan who is in no group of the draft.
 * The group must be of the student's own angkatan: a group holds one.
 * The groups and the student are read here and never taken from the
 * browser. A student added to a group of another place keeps their own
 * program studi and jalur of now, so the check of the draft can tell
 * later whether those changed.
 */
export function addDraftMember(
  db: Database,
  actor: DraftActor,
  move: MoveInput,
): Promise<Parsed<null>> {
  const { studentId, toGroupId } = move;
  return changeDraft(db, actor, move, async (tx) => {
    const draft = await readAssignment(tx, EVERY_ROW, move);
    const groups = draft?.groups ?? [];
    const to = groups.find((group) => group.id === toGroupId);
    if (!to) return GROUP_NOT_IN_DRAFT;
    const from = groups.find((group) =>
      group.members.some((member) => member.id === studentId),
    );
    if (!from) return addOutsideStudent(tx, move.stage, studentId, to);
    const student = from.members.find((member) => member.id === studentId);
    if (!student || from.id === to.id) return NOT_IN_OTHER_GROUP;
    if (student.cohortYear !== to.cohortYear) return OTHER_COHORT;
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
