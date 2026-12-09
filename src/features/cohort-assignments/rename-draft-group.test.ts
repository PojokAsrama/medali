// Sample Tahun akademik of this file: 6034 to 6034.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { groupName } from "@/ui/group-code";
import { fixAssignment } from "./fix-assignment";
import { NAME_MISSING, NAME_TAKEN, NAME_TOO_LONG } from "./group-name";
import { GROUP_NOT_IN_DRAFT } from "./refusals";
import { renameDraftGroup } from "./rename-draft-group";
import { addCompleteTestDraft, fixTestDraft, testDraftOf } from "./test-drafts";
import { testLiveGroupsOf } from "./test-live-groups";
import { addTestActor, addTestKey, addTestLiveGroup } from "./test-records";

const inTestDatabase = withTestDatabase();

const PERIOD_YEAR = 6034;

/** The penetapan of Penanaman in the period of this file. */
function keyOf(db: Database) {
  return addTestKey(db, PERIOD_YEAR);
}

const YEAR = 2034;
const FIRST_NIM = 9983100001;
/** A complete draft stands at version 2: formed, then its mentors filled. */
async function sentKey(db: Database) {
  return { ...(await keyOf(db)), version: 2 };
}

async function addDraft(db: Database) {
  const draft = await addCompleteTestDraft(
    db,
    await keyOf(db),
    YEAR,
    FIRST_NIM,
    "UJINAMA",
  );
  const shown = await testDraftOf(db, await keyOf(db));
  const [first, second] = shown.groups;
  if (!first || !second) throw new Error("The draft has three groups.");
  return { ...draft, first, second };
}

async function names(db: Database): Promise<string[]> {
  const draft = await testDraftOf(db, await keyOf(db));
  return draft.groups.map(groupName);
}

describe("renameDraftGroup", () => {
  it("gives the group the name in place of its code, with a line in the log", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await addDraft(db);

      const renamed = await renameDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: first.id,
        name: "  Kelompok Uji Garuda ",
      });

      expect(renamed).toEqual({ ok: true, value: null });
      const draft = await testDraftOf(db, await keyOf(db));
      expect(draft.groups.map(groupName)).toContain("Kelompok Uji Garuda");
      expect(draft.version).toBe(3);
      expect(draft.log.map((line) => line.action)).toContain("group_renamed");
    });
  });

  it("keeps the name once the angkatan is fixed, on the kelompok in force", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await addDraft(db);
      const head = await addTestActor(db, ["head_of_unit"], "Kepala Uji Nama");
      await renameDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: first.id,
        name: "Kelompok Uji Garuda",
      });

      const fixed = await fixAssignment(db, head, {
        ...(await keyOf(db)),
        version: 3,
        decreeNumber: "KEP-UJINAMA",
        effectiveOn: `${YEAR}-09-01`,
      });

      expect(fixed.ok).toBe(true);
      const live = await testLiveGroupsOf(db, YEAR);
      expect(live.map((group) => group.name)).toContain("Kelompok Uji Garuda");
      expect(await names(db)).toContain("Kelompok Uji Garuda");
    });
  });

  it("lets a group keep its own name", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await addDraft(db);

      const renamed = await renameDraftGroup(db, actor, {
        ...(await sentKey(db)),
        groupId: first.id,
        name: groupName(first),
      });

      expect(renamed.ok).toBe(true);
    });
  });

  it("refuses an empty name, one of more than 40 characters, and one another group or a group in force holds, and says why", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first, second, large } = await addDraft(db);
      await addTestLiveGroup(db, large, { cohortYear: YEAR, number: 9 });
      const before = await names(db);
      const key = await sentKey(db);
      const rename = (name: string) =>
        renameDraftGroup(db, actor, { ...key, groupId: first.id, name });

      expect(await rename("")).toEqual({ ok: false, error: NAME_MISSING });
      expect(await rename("x".repeat(41))).toEqual({
        ok: false,
        error: NAME_TOO_LONG,
      });
      expect(await rename(groupName(second))).toEqual({
        ok: false,
        error: NAME_TAKEN,
      });
      expect(await rename("KP T1-UJINAMA Pajak-09")).toEqual({
        ok: false,
        error: NAME_TAKEN,
      });
      expect(await names(db)).toEqual(before);
      expect((await testDraftOf(db, await keyOf(db))).version).toBe(2);
    });
  });

  it("refuses a group that is not of the draft, and a fixed angkatan", async () => {
    await inTestDatabase(async (db) => {
      const { actor, first } = await addDraft(db);
      const input = {
        ...(await sentKey(db)),
        groupId: first.id,
        name: "Kelompok Uji Baru",
      };

      const unknown = await renameDraftGroup(db, actor, {
        ...input,
        groupId: "11111111-1111-4111-8111-111111111111",
      });
      await fixTestDraft(db, await keyOf(db));
      const fixed = await renameDraftGroup(db, actor, input);

      expect(unknown).toEqual(GROUP_NOT_IN_DRAFT);
      expect(fixed.ok).toBe(false);
      expect(await names(db)).not.toContain("Kelompok Uji Baru");
    });
  });
});
