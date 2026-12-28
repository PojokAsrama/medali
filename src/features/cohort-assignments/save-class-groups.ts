import type { Database } from "@/db/connect";
import type { Parsed } from "@/parsed";
import {
  type ClassSplit,
  NO_CLASS_TO_GROUP,
  splitByClass,
} from "./class-groups";
import type { DraftKey } from "./draft-change-input";
import { numberFileGroups } from "./group-file";
import { replaceDraft } from "./replace-draft";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

type Actor = Parameters<typeof replaceDraft>[1];

/**
 * The groups the classes of the students of a Tahapan who wait for a
 * group would make. Saves nothing. Refused when none of them has a class.
 */
export async function readClassSplit(
  db: Database,
  stage: number,
): Promise<Parsed<ClassSplit>> {
  const waiting = await readWaitingStudents(db, EVERY_ROW, stage);
  // The draft is replaced whole, so only the groups in force keep a name.
  const takenNames = await readTakenNames(db, stage, []);
  const split = splitByClass(waiting, takenNames);
  if (split.groups.length === 0) return { ok: false, error: NO_CLASS_TO_GROUP };
  return { ok: true, value: split };
}

/**
 * "Simpan" of "Mengikuti kelas akademik": the classes are read again
 * here, and their groups, with no mentor, take the place of the whole
 * draft of the Tahapan; see `replaceDraft`.
 */
export function saveClassGroups(
  db: Database,
  actor: Actor,
  key: DraftKey,
): Promise<Parsed<number>> {
  return replaceDraft(db, actor, key, async (tx) => {
    const split = await readClassSplit(tx, key.stage);
    if (!split.ok) return split;
    return { ok: true, value: numberFileGroups(split.value.groups) };
  });
}
