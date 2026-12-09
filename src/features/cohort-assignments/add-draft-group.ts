import type { Database } from "@/db/connect";
import { cohortAssignmentGroups } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { changeDraft, type DraftActor } from "./change-draft";
import type { NewGroupInput } from "./draft-change-input";
import { studentsOutside } from "./draft-students";
import { nameProblem } from "./group-name";
import { isAt, nextNumber, type Place } from "./group-places";
import { readLiveNumbers } from "./live-groups";
import { type DraftGroup, readAssignment } from "./stored-assignment";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

const PLACE_NOT_IN_DRAFT = {
  ok: false,
  error:
    "Pilih program studi, angkatan, dan jalur yang ada pada draf ini atau milik mahasiswa yang belum punya kelompok. Muat ulang halaman, lalu coba lagi.",
} as const;

/**
 * Whether a new group may stand at a place: one the groups of the draft
 * hold, or one of a waiting student of the Tahapan in no group of it.
 */
async function isOffered(
  tx: Database,
  stage: number,
  place: Place,
  groups: DraftGroup[],
): Promise<boolean> {
  if (groups.some((group) => isAt(place, group))) return true;
  const waiting = await readWaitingStudents(tx, EVERY_ROW, stage);
  return studentsOutside(groups, waiting).some((one) => isAt(place, one));
}

/**
 * "Tambah kelompok": adds an empty group to a draft, of a program studi,
 * angkatan and jalur that its groups already hold or that a waiting
 * student in no group of it holds, numbered after every group of the
 * draft and in force there. Refused for any other place and for a name
 * that may not be given; see `nameProblem`. Adds
 * "Menambah kelompok" to "Riwayat proses".
 */
export function addDraftGroup(
  db: Database,
  actor: DraftActor,
  input: NewGroupInput,
): Promise<Parsed<null>> {
  const { studyProgramId, cohortYear, entryPath } = input;
  const place = { studyProgramId, cohortYear, entryPath };
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      const draft = await readAssignment(tx, EVERY_ROW, input);
      const groups = draft?.groups ?? [];
      if (!(await isOffered(tx, input.stage, place, groups))) {
        return PLACE_NOT_IN_DRAFT;
      }
      const taken = await readTakenNames(tx, [cohortYear], groups);
      const problem = nameProblem(input.name, taken);
      if (problem !== null) return { ok: false, error: problem };
      const live = await readLiveNumbers(tx, [cohortYear]);
      await tx.insert(cohortAssignmentGroups).values({
        assignmentId: stored.id,
        ...place,
        number: nextNumber(place, [...groups, ...live]),
        name: input.name.trim(),
      });
      return { ok: true, value: null };
    },
    "group_added",
  );
}
