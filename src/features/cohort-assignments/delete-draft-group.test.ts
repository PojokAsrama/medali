// Sample Tahun akademik of this file: 6035 to 6035.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { addDraftGroup } from "./add-draft-group";
import { deleteDraftGroup } from "./delete-draft-group";
import { GROUP_NOT_IN_DRAFT, STILL_HAS_MEMBERS } from "./refusals";
import { addTestDraft, fixTestDraft, testDraftOf } from "./test-drafts";
import { addTestKey } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6035;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, PERIOD_YEAR);
}

const YEAR = 2035;
const FIRST_NIM = 9983200001;

/** A draft with an empty group added to it, which leaves it at version 2. */
async function addDraftWithEmptyGroup(db: Database) {
  const draft = await addTestDraft(
    db,
    await keyOf(db),
    YEAR,
    FIRST_NIM,
    "UJIHAPUS",
  );
  const added = await addDraftGroup(db, draft.actor, {
    ...(await keyOf(db)),
    version: 1,
    studyProgramId: draft.small,
    cohortYear: YEAR,
    entryPath: "regular",
    name: "Kelompok Uji Kosong",
  });
  if (!added.ok) throw new Error(added.error);
  const shown = await testDraftOf(db, await keyOf(db));
  const empty = shown.groups.find((group) => group.members.length === 0);
  const full = shown.groups.find((group) => group.members.length > 0);
  if (!empty || !full) throw new Error("The draft has an empty group.");
  return { ...draft, empty, full };
}

async function sentKey(db: Database) {
  return { ...(await keyOf(db)), version: 2 };
}

describe("deleteDraftGroup", () => {
  it("takes an empty group and its mentor choice out of the draft, with a line in the log", async () => {
    await inTestDatabase(async (db) => {
      const { actor, empty } = await addDraftWithEmptyGroup(db);

      const deleted = await deleteDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: empty.id,
      });

      expect(deleted).toEqual({ ok: true, value: null });
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.groups.map((group) => group.id)).not.toContain(empty.id);
      expect(draft.groups).toHaveLength(3);
      expect(draft.log.map((line) => line.action)).toContain("group_deleted");
    });
  });

  it("refuses a group that still has members, and takes nothing out", async () => {
    await inTestDatabase(async (db) => {
      const { actor, full } = await addDraftWithEmptyGroup(db);

      const deleted = await deleteDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: full.id,
      });

      expect(deleted).toEqual(STILL_HAS_MEMBERS);
      expect((await testDraftOf(db, await keyOf(db))).groups).toHaveLength(4);
    });
  });

  it("refuses a group that is not of the draft, and a fixed angkatan", async () => {
    await inTestDatabase(async (db) => {
      const { actor, empty } = await addDraftWithEmptyGroup(db);

      const unknown = await deleteDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: "11111111-1111-4111-8111-111111111111",
      });
      await fixTestDraft(db, await keyOf(db));
      const fixed = await deleteDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: empty.id,
      });

      expect(unknown).toEqual(GROUP_NOT_IN_DRAFT);
      expect(fixed.ok).toBe(false);
      expect((await testDraftOf(db, await keyOf(db))).groups).toHaveLength(4);
    });
  });
});
