import type { Database } from "@/db/connect";
import type { Parsed } from "@/parsed";
import type { AssignmentKey } from "./assignment-key";
import { checkOfGroups, whatHoldsBack } from "./draft-check";
import { readPlaceableStudents } from "./placeable-students";
import { NO_DRAFT } from "./refusals";
import { readAssignment, type StoredAssignment } from "./stored-assignment";
import { EVERY_ROW } from "./visible-assignments";

/**
 * The draft of a Tahapan when it may be submitted and fixed, or what
 * holds it back: a group without a mentor or without a member, a
 * student it needs in no group (see `readPlaceableStudents`), or a
 * member whose program studi or jalur is not that of their group any
 * more. The groups and the students are read here and never taken from
 * the browser, since a switched-off button protects nothing.
 */
export async function readCompleteDraft(
  tx: Database,
  key: AssignmentKey,
): Promise<Parsed<StoredAssignment>> {
  const [draft, { allowed, needed }] = await Promise.all([
    readAssignment(tx, EVERY_ROW, key),
    readPlaceableStudents(tx, EVERY_ROW, key),
  ]);
  if (draft === null) return NO_DRAFT;
  const heldBack = whatHoldsBack(checkOfGroups(draft.groups, allowed, needed));
  if (heldBack !== null) return { ok: false, error: heldBack };
  return { ok: true, value: draft };
}
