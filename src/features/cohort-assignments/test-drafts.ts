import { eq } from "drizzle-orm";
import type { Database } from "@/db/connect";
import { cohortAssignments } from "@/db/schema";
import type { DraftKey } from "./draft-change-input";
import { fillDraftMentors } from "./fill-draft-mentors";
import { fixAssignment } from "./fix-assignment";
import { type GroupToSave, replaceDraft } from "./replace-draft";
import {
  type DraftGroup,
  readAssignment,
  type StoredAssignment,
} from "./stored-assignment";
import {
  addTestActor,
  addTestMentor,
  addTestProgram,
  addTestStudents,
  type TestActor,
} from "./test-records";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents, type WaitingStudent } from "./waiting-students";

const TEST_GROUP_SIZE = 30;

function placeOf(student: WaitingStudent): string {
  return `${student.entryPath} ${student.studyProgramId}`;
}

/**
 * The waiting students of each program studi and jalur, by NIM, cut into
 * groups of 30 at most, numbered from 1 there and shown by their code.
 */
function testGroupsByNim(waiting: WaitingStudent[]): GroupToSave[] {
  const groups: GroupToSave[] = [];
  const open = new Map<string, GroupToSave>();
  for (const student of waiting) {
    const place = placeOf(student);
    let group = open.get(place);
    if (!group || group.studentIds.length === TEST_GROUP_SIZE) {
      group = {
        studyProgramId: student.studyProgramId,
        entryPath: student.entryPath,
        number: (group?.number ?? 0) + 1,
        name: null,
        studentIds: [],
      };
      open.set(place, group);
      groups.push(group);
    }
    group.studentIds.push(student.id);
  }
  return groups;
}

/**
 * Forms the draft of an angkatan from every student who waits for a
 * group, by NIM in groups of 30 at most, as a file of groups would.
 */
export function formTestDraft(
  db: Database,
  actor: TestActor,
  key: DraftKey,
): ReturnType<typeof replaceDraft> {
  return replaceDraft(db, actor, key, async (tx) => {
    const waiting = await readWaitingStudents(tx, EVERY_ROW, key.cohortYear);
    return { ok: true, value: testGroupsByNim(waiting) };
  });
}

/** A made-up draft for the checks of the changes to a draft. */
export interface TestDraft {
  /** The Pegawai UPK who formed the groups. */
  actor: TestActor;
  /** The program studi with two groups of 30, named `<tag> Pajak`. */
  large: number;
  /** The program studi with one group of 20, named `<tag> Akuntansi`. */
  small: number;
}

/**
 * Forms the groups of an angkatan of 60 students in one program studi
 * and 20 in another, by NIM. The 60 take the NIMs from the first one
 * given and the 20 those from 100 after it. Each file of checks writes
 * its first NIM out, so the check of sample NIMs sees that no two share
 * one.
 */
export async function addTestDraft(
  db: Database,
  cohortYear: number,
  firstNim: number,
  tag: string,
): Promise<TestDraft> {
  const large = await addTestProgram(db, `${tag} Pajak`);
  const small = await addTestProgram(db, `${tag} Akuntansi`);
  await addTestStudents(db, large, 60, firstNim, { cohortYear });
  await addTestStudents(db, small, 20, firstNim + 100, { cohortYear });
  const actor = await addTestActor(db, ["upk_staff"], `Pegawai ${tag}`);
  const formed = await formTestDraft(db, actor, { cohortYear, version: 0 });
  if (!formed.ok) throw new Error(formed.error);
  return { actor, large, small };
}

/**
 * The same draft with a mentor of its own chosen for each of its three
 * groups, which leaves it at version 2: one that may be submitted and
 * fixed.
 */
export async function addCompleteTestDraft(
  db: Database,
  cohortYear: number,
  firstNim: number,
  tag: string,
): Promise<TestDraft> {
  const draft = await addTestDraft(db, cohortYear, firstNim, tag);
  for (const name of ["Adi", "Budi", "Citra"]) {
    await addTestMentor(db, { name: `Pengasuh ${tag} ${name}` });
  }
  const filled = await fillDraftMentors(db, draft.actor, {
    cohortYear,
    version: 1,
  });
  if (!filled.ok) throw new Error(filled.error);
  return draft;
}

/**
 * The same draft fixed by a Kepala Unit named `Kepala <tag>`, which
 * leaves it at version 3 with its three groups in force.
 */
export async function addFixedTestDraft(
  db: Database,
  cohortYear: number,
  firstNim: number,
  tag: string,
): Promise<TestDraft & { head: TestActor }> {
  const draft = await addCompleteTestDraft(db, cohortYear, firstNim, tag);
  const head = await addTestActor(db, ["head_of_unit"], `Kepala ${tag}`);
  const fixed = await fixAssignment(db, head, {
    cohortYear,
    version: 2,
    decreeNumber: `KEP-${tag}`,
    effectiveOn: `${cohortYear}-09-01`,
  });
  if (!fixed.ok) throw new Error(fixed.error);
  return { ...draft, head };
}

export async function testDraftOf(
  db: Database,
  cohortYear: number,
): Promise<StoredAssignment> {
  const draft = await readAssignment(db, EVERY_ROW, cohortYear);
  if (!draft) throw new Error("The angkatan has no penetapan.");
  return draft;
}

/** The groups of a draft that are of one program studi, by number. */
export async function testGroupsOf(
  db: Database,
  cohortYear: number,
  studyProgramId: number,
): Promise<DraftGroup[]> {
  const draft = await testDraftOf(db, cohortYear);
  return draft.groups.filter(
    (group) => group.studyProgramId === studyProgramId,
  );
}

/** Makes the penetapan of an angkatan a fixed one. */
export async function fixTestDraft(
  db: Database,
  cohortYear: number,
): Promise<void> {
  await db
    .update(cohortAssignments)
    .set({
      status: "fixed",
      decreeNumber: "KEP-UJI/2041",
      effectiveOn: "2041-09-01",
    })
    .where(eq(cohortAssignments.cohortYear, cohortYear));
}
