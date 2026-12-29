import { createHash } from "node:crypto";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import { STEP_ACTIONS } from "./assignment-steps";
import {
  CLASSES_CHANGED,
  type ClassSplit,
  NO_CLASS_TO_GROUP,
  NO_CLASS_TO_REGROUP,
  NOBODY_TO_REGROUP,
  NOBODY_WAITS,
  splitByClass,
} from "./class-groups";
import type { DraftKey } from "./draft-change-input";
import { numberFileGroups } from "./group-file";
import { readPlaceableStudents } from "./placeable-students";
import { NOT_ALLOWED } from "./refusals";
import { replaceDraft } from "./replace-draft";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";

const NOTHING_WAITS = { nobody: NOBODY_WAITS, noClass: NO_CLASS_TO_GROUP };
const NOTHING_TO_REGROUP = {
  nobody: NOBODY_TO_REGROUP,
  noClass: NO_CLASS_TO_REGROUP,
};

type Actor = Parameters<typeof replaceDraft>[1];

/**
 * The groups the classes of the students a draft needs would make: those
 * who wait for a group, or the members of the groups a regrouping forms
 * anew. Saves nothing. Refused for a role that may not form
 * groups, and when there is no such student or none has a class.
 */
export async function readClassSplit(
  db: Database,
  actor: Actor,
  key: AssignmentKey,
): Promise<Parsed<ClassSplit>> {
  if (!may(actor.roles, STEP_ACTIONS.form)) return NOT_ALLOWED;
  const { needed } = await readPlaceableStudents(db, EVERY_ROW, key);
  const words = key.round > 0 ? NOTHING_TO_REGROUP : NOTHING_WAITS;
  if (needed.length === 0) return { ok: false, error: words.nobody };
  // The draft is replaced whole, so only the groups in force keep a name.
  const takenNames = await readTakenNames(db, key, []);
  const split = splitByClass(needed, takenNames);
  if (split.groups.length === 0) return { ok: false, error: words.noClass };
  return { ok: true, value: split };
}

/** A short mark that differs as soon as a name or a member of a split does. */
export function markOf(split: ClassSplit): string {
  return createHash("sha256").update(JSON.stringify(split)).digest("hex");
}

/**
 * "Simpan" of "Mengikuti kelas akademik": the classes are read again
 * here, and their groups, with no mentor, take the place of the whole
 * draft of the Tahapan; see `replaceDraft`. Refused when they are not the
 * split that was shown, whose mark is sent along.
 */
export function saveClassGroups(
  db: Database,
  actor: Actor,
  key: DraftKey,
  shownMark: string,
): Promise<Parsed<number>> {
  return replaceDraft(db, actor, key, async (tx) => {
    const split = await readClassSplit(tx, actor, key);
    if (!split.ok) return split;
    if (markOf(split.value) !== shownMark) {
      return { ok: false, error: CLASSES_CHANGED };
    }
    return { ok: true, value: numberFileGroups(split.value.groups) };
  });
}
