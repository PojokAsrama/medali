import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { groupName } from "@/ui/group-code";
import { addDraftGroup } from "./add-draft-group";
import { NAME_MISSING, NAME_TAKEN } from "./group-name";
import { DRAFT_CHANGED } from "./refusals";
import { addTestDraft, fixTestDraft, testDraftOf } from "./test-drafts";
import { addTestLiveGroup } from "./test-records";

const inTestDatabase = withTestDatabase();

const YEAR = 2033;
const FIRST_NIM = 9983000001;
const KEY = { cohortYear: YEAR, version: 1 };

async function addDraft(db: Database) {
  return addTestDraft(db, YEAR, FIRST_NIM, "UJITAMBAH");
}

async function names(db: Database): Promise<string[]> {
  const draft = await testDraftOf(db, YEAR);
  return draft.groups.map(groupName);
}

describe("addDraftGroup", () => {
  it("adds an empty group of the program studi and jalur, numbered after the others, with a line in the log", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large } = await addDraft(db);

      const added = await addDraftGroup(db, actor, {
        ...KEY,
        studyProgramId: large,
        entryPath: "regular",
        name: " KP 33-UJITAMBAH Pajak-03 ",
      });

      expect(added).toEqual({ ok: true, value: null });
      const draft = await testDraftOf(db, YEAR);
      const group = draft.groups.find((one) => one.number === 3);
      expect(group).toMatchObject({
        studyProgramId: large,
        entryPath: "regular",
        name: "KP 33-UJITAMBAH Pajak-03",
        mentor: null,
        members: [],
      });
      expect(draft.version).toBe(2);
      expect(draft.log.map((line) => line.action)).toContain("group_added");
    });
  });

  it("numbers the group after a group in force of the same place", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large } = await addDraft(db);
      await addTestLiveGroup(db, large, { cohortYear: YEAR, number: 7 });

      await addDraftGroup(db, actor, {
        ...KEY,
        studyProgramId: large,
        entryPath: "regular",
        name: "Kelompok Uji Elang",
      });

      const draft = await testDraftOf(db, YEAR);
      const group = draft.groups.find(
        (one) => one.name === "Kelompok Uji Elang",
      );
      expect(group?.number).toBe(8);
    });
  });

  it("refuses a program studi or jalur the draft does not hold, and adds nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large } = await addDraft(db);

      const added = await addDraftGroup(db, actor, {
        ...KEY,
        studyProgramId: large,
        entryPath: "transfer",
        name: "Kelompok Uji Lain",
      });

      expect(added.ok).toBe(false);
      expect(await names(db)).toHaveLength(3);
    });
  });

  it("refuses an empty name and one another group is shown by, and says why", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large } = await addDraft(db);
      const place = { studyProgramId: large, entryPath: "regular" } as const;
      const [taken] = await names(db);

      const empty = await addDraftGroup(db, actor, {
        ...KEY,
        ...place,
        name: "  ",
      });
      const twice = await addDraftGroup(db, actor, {
        ...KEY,
        ...place,
        name: taken?.toLowerCase() ?? "",
      });

      expect(empty).toEqual({ ok: false, error: NAME_MISSING });
      expect(twice).toEqual({ ok: false, error: NAME_TAKEN });
      expect(await names(db)).toHaveLength(3);
    });
  });

  it("refuses a change made from an older draft, and a fixed angkatan", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large } = await addDraft(db);
      const input = {
        ...KEY,
        studyProgramId: large,
        entryPath: "regular",
        name: "Kelompok Uji Baru",
      } as const;

      const stale = await addDraftGroup(db, actor, { ...input, version: 0 });
      await fixTestDraft(db, YEAR);
      const fixed = await addDraftGroup(db, actor, input);

      expect(stale).toEqual(DRAFT_CHANGED);
      expect(fixed.ok).toBe(false);
      expect(await names(db)).toHaveLength(3);
    });
  });
});
