import type { Database } from "@/db/connect";
import { cohortAssignmentGroups } from "@/db/schema";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import { changeDraft, type DraftActor } from "./change-draft";
import type { NewGroupInput } from "./draft-change-input";
import { studentsOutside } from "./draft-students";
import { nameProblem } from "./group-name";
import { isAt, nextNumber, type Place } from "./group-places";
import { readLiveNumbers } from "./live-groups";
import { readPlaceableStudents } from "./placeable-students";
import { type DraftGroup, readAssignment } from "./stored-assignment";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";

const PLACE_NOT_IN_DRAFT = {
  ok: false,
  error:
    "Pilih program studi dan jalur yang ada pada draf ini atau milik mahasiswa yang belum punya kelompok. Muat ulang halaman, lalu coba lagi.",
} as const;

/**
 * Whether a new group may stand at a place: one the groups of the draft
 * hold, or one of a student it may hold and who is in no group of it.
 */
async function isOffered(
  tx: Database,
  key: AssignmentKey,
  place: Place,
  groups: DraftGroup[],
): Promise<boolean> {
  if (groups.some((group) => isAt(place, group))) return true;
  const { allowed } = await readPlaceableStudents(tx, EVERY_ROW, key);
  return studentsOutside(groups, allowed).some((one) => isAt(place, one));
}

/**
 * "Tambah kelompok": adds an empty group to a draft, of a program studi
 * and jalur that its groups already hold or that a waiting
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
  const { stage, studyProgramId, entryPath } = input;
  const place = { studyProgramId, entryPath };
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      const draft = await readAssignment(tx, EVERY_ROW, input);
      const groups = draft?.groups ?? [];
      if (!(await isOffered(tx, input, place, groups))) {
        return PLACE_NOT_IN_DRAFT;
      }
      const taken = await readTakenNames(tx, input, groups);
      const problem = nameProblem(input.name, taken);
      if (problem !== null) return { ok: false, error: problem };
      const live = await readLiveNumbers(tx, stage);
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
