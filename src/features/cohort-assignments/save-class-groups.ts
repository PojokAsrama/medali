import { createHash } from "node:crypto";
import { may } from "@/auth/access";
import type { Database } from "@/db/connect";
import type { Parsed } from "@/parsed";
import { STEP_ACTIONS } from "./assignment-steps";
import {
  CLASSES_CHANGED,
  type ClassSplit,
  NO_CLASS_TO_GROUP,
  NOBODY_WAITS,
  splitByClass,
} from "./class-groups";
import type { DraftKey } from "./draft-change-input";
import { numberFileGroups } from "./group-file";
import { NOT_ALLOWED } from "./refusals";
import { replaceDraft } from "./replace-draft";
import { readTakenNames } from "./taken-names";
import { EVERY_ROW } from "./visible-assignments";
import { readWaitingStudents } from "./waiting-students";

type Actor = Parameters<typeof replaceDraft>[1];

/**
 * The groups the classes of the students of a Tahapan who wait for a
 * group would make. Saves nothing. Refused for a role that may not form
 * groups, and when nobody waits or none of them has a class.
 */
export async function readClassSplit(
  db: Database,
  actor: Actor,
  stage: number,
): Promise<Parsed<ClassSplit>> {
  if (!may(actor.roles, STEP_ACTIONS.form)) return NOT_ALLOWED;
  const waiting = await readWaitingStudents(db, EVERY_ROW, stage);
  if (waiting.length === 0) return { ok: false, error: NOBODY_WAITS };
  // The draft is replaced whole, so only the groups in force keep a name.
  const takenNames = await readTakenNames(db, stage, []);
  const split = splitByClass(waiting, takenNames);
  if (split.groups.length === 0) return { ok: false, error: NO_CLASS_TO_GROUP };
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
    const split = await readClassSplit(tx, actor, key.stage);
    if (!split.ok) return split;
    if (markOf(split.value) !== shownMark) {
      return { ok: false, error: CLASSES_CHANGED };
    }
    return { ok: true, value: numberFileGroups(split.value.groups) };
  });
}
