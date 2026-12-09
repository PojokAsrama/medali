// Sample Tahun akademik of this file: 6033 to 6033.
import { describe, expect, it } from "vitest";
import type { Database } from "@/db/connect";
import { withTestDatabase } from "@/db/test-database";
import { groupName } from "@/ui/group-code";
import { addDraftGroup } from "./add-draft-group";
import { NAME_MISSING, NAME_TAKEN } from "./group-name";
import { DRAFT_CHANGED } from "./refusals";
import { addTestDraft, fixTestDraft, testDraftOf } from "./test-drafts";
import { addTestKey, addTestLiveGroup, addTestStudents } from "./test-records";

const inTestDatabase = withTestDatabase();

const YEAR = 2033;
const FIRST_NIM = 9983000001;
const PERIOD_YEAR = 6033;

/** A formed draft, and the key of its version 1 with the angkatan of its groups. */
async function addDraft(db: Database) {
  const key = await addTestKey(db, PERIOD_YEAR);
  const draft = await addTestDraft(db, key, YEAR, FIRST_NIM, "UJITAMBAH");
  return { ...draft, input: { ...key, version: 1, cohortYear: YEAR } };
}

async function names(db: Database): Promise<string[]> {
  const draft = await testDraftOf(db, await addTestKey(db, PERIOD_YEAR));
  return draft.groups.map(groupName);
}

describe("addDraftGroup", () => {
  it("adds an empty group of the program studi, angkatan and jalur, numbered after the others, with a line in the log", async () => {
    await inTestDatabase(async (db) => {
      const { key, actor, large, input } = await addDraft(db);

      const added = await addDraftGroup(db, actor, {
        ...input,
        studyProgramId: large,
        entryPath: "regular",
        name: " KP 33-UJITAMBAH Pajak-03 ",
      });

      expect(added).toEqual({ ok: true, value: null });
      const draft = await testDraftOf(db, key);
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
      const { key, actor, large, input } = await addDraft(db);
      await addTestLiveGroup(db, large, { cohortYear: YEAR, number: 7 });

      await addDraftGroup(db, actor, {
        ...input,
        studyProgramId: large,
        entryPath: "regular",
        name: "Kelompok Uji Elang",
      });

      const draft = await testDraftOf(db, key);
      const group = draft.groups.find(
        (one) => one.name === "Kelompok Uji Elang",
      );
      expect(group?.number).toBe(8);
    });
  });

  it("adds a group for the angkatan of a waiting student the draft does not hold yet", async () => {
    await inTestDatabase(async (db) => {
      const { key, actor, large, input } = await addDraft(db);
      await addTestStudents(db, large, 1, FIRST_NIM + 500, {
        cohortYear: YEAR - 1,
      });
      await addTestLiveGroup(db, large, { cohortYear: YEAR - 1, number: 4 });

      const added = await addDraftGroup(db, actor, {
        ...input,
        studyProgramId: large,
        cohortYear: YEAR - 1,
        entryPath: "regular",
        name: "Kelompok Uji Kakak",
      });
      const otherPath = await addDraftGroup(db, actor, {
        ...input,
        version: 2,
        studyProgramId: large,
        cohortYear: YEAR - 1,
        entryPath: "transfer",
        name: "Kelompok Uji Alih",
      });

      expect(added).toEqual({ ok: true, value: null });
      expect(otherPath.ok).toBe(false);
      const draft = await testDraftOf(db, key);
      const group = draft.groups.find(
        (one) => one.name === "Kelompok Uji Kakak",
      );
      expect(group).toMatchObject({ cohortYear: YEAR - 1, number: 5 });
    });
  });

  it("refuses a program studi, angkatan or jalur the draft does not hold, and adds nothing", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large, input } = await addDraft(db);

      const added = await addDraftGroup(db, actor, {
        ...input,
        studyProgramId: large,
        entryPath: "transfer",
        name: "Kelompok Uji Lain",
      });
      const ofOtherYear = await addDraftGroup(db, actor, {
        ...input,
        studyProgramId: large,
        cohortYear: YEAR - 1,
        entryPath: "regular",
        name: "Kelompok Uji Lain",
      });

      expect(added.ok).toBe(false);
      expect(ofOtherYear.ok).toBe(false);
      expect(await names(db)).toHaveLength(3);
    });
  });

  it("refuses an empty name and one another group is shown by, and says why", async () => {
    await inTestDatabase(async (db) => {
      const { actor, large, input } = await addDraft(db);
      const place = { studyProgramId: large, entryPath: "regular" } as const;
      const [taken] = await names(db);

      const empty = await addDraftGroup(db, actor, {
        ...input,
        ...place,
        name: "  ",
      });
      const twice = await addDraftGroup(db, actor, {
        ...input,
        ...place,
        name: taken?.toLowerCase() ?? "",
      });

      expect(empty).toEqual({ ok: false, error: NAME_MISSING });
      expect(twice).toEqual({ ok: false, error: NAME_TAKEN });
      expect(await names(db)).toHaveLength(3);
    });
  });

  it("refuses a change made from an older draft, and a fixed Tahapan", async () => {
    await inTestDatabase(async (db) => {
      const { key, actor, large, input } = await addDraft(db);
      const sent = {
        ...input,
        studyProgramId: large,
        entryPath: "regular",
        name: "Kelompok Uji Baru",
      } as const;

      const stale = await addDraftGroup(db, actor, { ...sent, version: 0 });
      await fixTestDraft(db, key);
      const fixed = await addDraftGroup(db, actor, sent);

      expect(stale).toEqual(DRAFT_CHANGED);
      expect(fixed.ok).toBe(false);
      expect(await names(db)).toHaveLength(3);
    });
  });
});
