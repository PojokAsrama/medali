import type { Database } from "@/db/connect";
import { cohortAssignmentGroups } from "@/db/schema";
import type { Parsed } from "@/parsed";
import { changeDraft, type DraftActor } from "./change-draft";
import type { NewGroupInput } from "./draft-change-input";
import { nameProblem } from "./group-name";
import { nextNumber } from "./group-places";
import { readLiveNumbers } from "./live-groups";
import { readAssignment } from "./stored-assignment";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";

const PLACE_NOT_IN_DRAFT = {
  ok: false,
  error:
    "Pilih program studi dan jalur yang ada pada draf ini. Muat ulang halaman, lalu coba lagi.",
} as const;

/**
 * "Tambah kelompok": adds an empty group to a draft, of a program studi
 * and jalur that its groups already hold, numbered after every group of
 * the draft and in force there. Refused for a place the draft does not
 * hold and for a name that may not be given; see `nameProblem`. Adds
 * "Menambah kelompok" to "Riwayat proses".
 */
export function addDraftGroup(
  db: Database,
  actor: DraftActor,
  input: NewGroupInput,
): Promise<Parsed<null>> {
  const { studyProgramId, entryPath } = input;
  const place = { studyProgramId, entryPath };
  return changeDraft(
    db,
    actor,
    input,
    async (tx, stored) => {
      const draft = await readAssignment(tx, EVERY_ROW, stored.cohortYear);
      const groups = draft?.groups ?? [];
      const atPlace = groups.filter(
        (group) =>
          group.studyProgramId === studyProgramId &&
          group.entryPath === entryPath,
      );
      if (atPlace.length === 0) return PLACE_NOT_IN_DRAFT;
      const taken = await readTakenNames(tx, stored.cohortYear, groups);
      const problem = nameProblem(input.name, taken);
      if (problem !== null) return { ok: false, error: problem };
      const live = await readLiveNumbers(tx, stored.cohortYear);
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
